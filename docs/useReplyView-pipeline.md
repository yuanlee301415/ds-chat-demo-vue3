# useReplyView 链路梳理

> 范围：`src/components/messages/useReplyView.ts` 及其上下游——从流式事件写入消息，到时间线、正文、引用角标与搜索面板的完整链路。
>
> 本文按当前工作区代码梳理；逻辑与 DOC-08 提交后的版本一致。

## 0. 一句话结论

`useReplyView` 是 `buildReplyView` 之上的**稳定来源缓存层**：

- `buildReplyView` 是纯函数，每次消息变化都重新推导 `steps / answer / sources / searchResults`；
- `useReplyView` 只做一件事——在来源内容没变时复用旧的 `sources` 数组，避免流式更新让 Markdown 反复重解析引用；
- 其余字段始终取最新一次 `buildReplyView` 的结果，不缓存、不合并。

## 1. 职责边界

| 层 | 位置 | 职责 |
|---|---|---|
| 流式接入 | [`stores/stream.ts`](../src/stores/stream.ts) | 消费 SSE、`applyEvent` 合并内容块、按 rAF 批量写回会话 |
| 数据层 | [`stores/session.ts`](../src/stores/session.ts) | 持有 `sessionCache`，消息对象从这里进入组件树 |
| 消息列表 | [`components/messages/MessageList.vue`](../src/components/messages/MessageList.vue) | 选出可见消息，计算 `streaming`，按消息 id 渲染 `AssistantMessage` |
| 视图适配 | [`components/messages/useReplyView.ts`](../src/components/messages/useReplyView.ts) | 调 `buildReplyView`，稳定 `sources`，返回 `ReplyView` |
| 视图推导 | [`services/chat/view.ts`](../src/services/chat/view.ts) | 两阶段推导（来源 → 时间线），生成步骤、正文、来源、搜索结果 |
| 展示层 | [`AssistantMessage.vue`](../src/components/messages/AssistantMessage.vue)、[`ReplyArea.vue`](../src/components/messages/ReplyArea.vue) | 时间线、正文、底部汇总与操作区 |
| Markdown | [`MarkdownContent.vue`](../src/components/markdown/MarkdownContent.vue)、[`parse.ts`](../src/services/markdown/parse.ts) | 解析 Markdown，把 `[citation:N]` 换成引用角标 |
| 搜索面板 | [`stores/ui.ts`](../src/stores/ui.ts)、[`SearchPanel.vue`](../src/components/search/SearchPanel.vue) | 打开/关闭来源面板，展示 `Source[]` |

## 2. 端到端数据流

```mermaid
flowchart TD
  A["SSE 事件"] --> B["applyEvent：追加/更新 AssistantMessage.blocks"]
  B --> C["rAF flush：updateReply 替换 sessionCache 里的消息对象"]
  C --> D["SessionView / MessageList：传入 message 与 streaming"]
  D --> E["AssistantMessage"]
  E --> F["useReplyView.raw = buildReplyView(message, streaming)"]
  F --> G["buildReplyView：两阶段推导（来源 → 时间线）"]
  G --> H["raw ReplyView：steps / answer / sources / searchResults"]
  H --> I["watch(raw)：逐字段比较 sources"]
  I --> J["sources shallowRef：未变则保留旧数组"]
  H --> K["view computed：raw 或 {...raw, sources}"]
  J --> K
  K --> L["ReplyArea：steps / sources"]
  K --> M["MarkdownContent：answer.markdown + sources"]
  K --> N["底部搜索结果 / 搜索面板"]
```

一次流式增量的时序：

```mermaid
sequenceDiagram
  participant S as StreamStore
  participant C as SessionCache
  participant A as AssistantMessage
  participant U as useReplyView
  participant B as buildReplyView
  participant M as MarkdownContent
  S->>C: applyEvent + rAF flush
  C-->>A: props.message / props.streaming
  A->>U: message() / streaming()
  U->>B: buildReplyView(reply, streaming)
  B-->>U: raw ReplyView
  U->>U: watch(raw) 比较 sources
  U-->>A: view computed
  A->>M: answer.markdown + view.sources
  M->>M: toMdAst（按渲染耗时节流）
```

> 图中的 `useReplyView` / `buildReplyView` 是函数调用关系，不是独立服务；`AssistantMessage` 每个消息实例各有一份缓存。

## 3. useReplyView 内部逻辑

### 3.1 代码骨架

```ts
const sameSource = (a: Source, b: Source) =>
  a.url === b.url &&
  a.title === b.title &&
  a.siteName === b.siteName &&
  a.publishedAt === b.publishedAt &&
  a.snippet === b.snippet &&
  a.siteIcon === b.siteIcon &&
  a.index === b.index

export const useReplyView = (message: () => AssistantMessage, streaming: () => boolean) => {
  const raw = computed(() => buildReplyView(message(), streaming()))
  const sources = shallowRef<Source[]>(raw.value.sources)

  watch(raw, (next) => {
    const previous = sources.value
    if (
      previous.length !== next.sources.length ||
      !previous.every((source, index) => sameSource(source, next.sources[index]))
    ) {
      sources.value = next.sources
    }
  })

  return computed<ReplyView>(() =>
    raw.value.sources === sources.value ? raw.value : { ...raw.value, sources: sources.value },
  )
}
```

### 3.2 四个关键对象

| 对象 | 类型 | 作用 | 何时变化 |
|---|---|---|---|
| `raw` | `ComputedRef<ReplyView>` | 每次都调用 `buildReplyView`，拿到完整新视图 | `message()` 或 `streaming()` 依赖变化时 |
| `sources` | `ShallowRef<Source[]>` | 当前对外发布、可复用的来源数组 | `watch(raw)` 发现来源字段变化时 |
| `watch(raw)` | 副作用 | 比较新旧来源；只在内容变化时替换 | `raw` 重算后、组件重渲染前（默认 `pre` flush） |
| `view` | `ComputedRef<ReplyView>` | 组合最新 `raw` 与稳定 `sources`，返回给组件 | `raw` 或 `sources` 变化时 |

### 3.3 三种分支

| 场景 | `watch` 行为 | 最终 `view` |
|---|---|---|
| 首次创建 | 不触发；`sources` 初始化自 `raw.value.sources` | `raw`（同一个数组） |
| 来源字段完全没变 | 不替换 `sources` | `{ ...raw, sources: 旧数组 }` |
| 新增/删除来源，或标题、站点名、摘要、图标、编号变化 | `sources.value = next.sources` | `raw`（`raw.sources` 已与 `sources` 同引用） |

关键点：

1. **`sources` 是唯一被缓存的字段**。`steps`、`answer`、`searchResults` 永远来自最新 `raw`，所以时间线、正文不会滞后。
2. **`sameSource` 必须覆盖 `Source` 的所有展示字段**。将来给 `Source` 加字段时，如果漏加比较，UI 会继续拿到旧数组，表现为“数据更新了但面板/角标没变”。
3. **`index` 也参与比较**。来源顺序变化会改变编号，必须替换数组，不能只看 URL。
4. **`watch` 默认 `pre` flush**：组件重渲染前先完成来源比较与替换，因此模板读到的 `view.sources` 已是本次更新后的结果。
5. **`shallowRef` 只跟踪数组替换**，不深度代理 `Source` 对象。`buildReplyView` 每次返回全新的 `Source` 对象，消费者不应在外部修改已发布的来源对象。

### 3.4 为什么需要这层缓存

`MarkdownContent` 的 AST 核心依赖两样东西（`disableLink` 是每个用法的静态开关）：

```ts
const ast = computed(() => toMdAst(throttled.value, { sources: props.sources, disableLink: props.disableLink ?? false }))
```

- `throttled.value` 由 `useThrottleMarkdownRender` 按渲染耗时动态节流；
- `props.sources` 是 `view.sources`。

如果 `buildReplyView` 每帧都产生新的 `sources` 数组，那么即使 Markdown 文本还没到下一次可渲染时间，`ast` 也会因为 `props.sources` 变化而重算，节流就失效了。`useReplyView` 把来源数组稳定下来后：

- 文本没到更新时机 → `sources` 不变 → `ast` 不重算；
- 文本到更新时机 → `throttled.value` 变化 → `ast` 正常重算；
- 来源真的变化（新引用、元数据补齐、编号变化）→ `sources` 替换 → `ast` 立即重算。

同时，`CitationLink` / `SourceCard` 拿到的 `Source` 对象保持引用稳定，减少无谓的 props 更新。

## 4. buildReplyView 的输出

### 4.1 输入与纯函数约束

[`buildReplyView(reply, streaming)`](../src/services/chat/view.ts) 只读 `reply.blocks`，不读 `status`、`error`，也不修改内容块。

- `status` / `error` 由 `AssistantMessage` 的 `describeReply()` 负责转成提示文案；
- `streaming` 只用于一件事：工具结果尚未到达时，把步骤状态判成 `wip` 还是 `failed`。

因此，`buildReplyView` 的输出是“内容块 → 界面结构”的纯映射，与请求状态、错误分类解耦。

### 4.2 两遍扫描

**第一遍：索引工具结果并登记工具来源**

- 按 `tool_use_id` 把 `web_search_tool_result` / `web_fetch_tool_result` 放进 `Map`；
- 遍历 `server_tool_use`，把搜索结果逐个登记进 `SourceRegistry`，同时按首次出现顺序写入 `searchResults`；
- 对 `kind === 'deep_search'` 的 `web_fetch_result`，把抓取页登记为来源；
- `open_page` / `read_link` / `find_in_page` 不登记来源。

> 概念上是两遍：第一遍先确定来源与编号，第二遍生成时间线。实现里第一遍拆成两次线性遍历（建结果 `Map`、遍历工具块登记来源），所以对 `blocks` 一共是三次遍历。

**第二遍：按内容块顺序生成时间线**

| 内容块 | 输出 | 合并/边界 |
|---|---|---|
| `thinking` | `ThinkingStep` | 相邻思考块合并；空思考不建步骤；非思考块断开合并 |
| `text`（普通） | 暂存到 `pendingText` | 遇到思考/工具步骤时收成 `PreambleStep`；末尾剩余的成为 `answer` |
| `text`（`isTemplate`） | 跳过 | 由 `describeReply` 展示；当前实现下不会打断相邻思考合并 |
| `server_tool_use` + `search` | `SearchStep` | 普通搜索按 `kind` 全局聚合到首次位置；深搜只合并紧邻同 `kind` 步骤 |
| `server_tool_use` + `open_page` | `OpenStep` | 只合并紧邻的 `open` 步骤 |
| `server_tool_use` + `find_in_page` | `FindStep` | 只合并紧邻的 `find` 步骤 |
| `server_tool_use` + `read_link` | `ReadLinkStep` | 只在 `wip` 时展示；完成/失败/中止后隐藏 |
| 工具结果块 | 不产生步骤 | 但会重置思考合并 |

### 4.3 输出四字段

| 字段 | 内容 | 主要消费方 |
|---|---|---|
| `steps` | 思考、前置说明、搜索、打开、查找、阅读链接的时间线 | `ReplyArea`、`getAreaTitle`、`getTotalThinkingSeconds` |
| `answer` | 最后一个思考/工具块之后的正文；`markdown` 含 `[citation:N]`，`text` 为无角标原文 | 正文 `MarkdownContent`、复制、`hasResponse`（经 `copyText`） |
| `sources` | 全文可引用的来源，按登记顺序编号 | 引用解析、角标、`SourceCard`、打开网页“查看全部” |
| `searchResults` | 只含搜索命中，按首次出现去重 | 底部搜索结果汇总、面板 |

来源编号规则：

1. **工具来源先编号**：第一遍会登记整条回复里的搜索命中与深搜抓取页；
2. **正文引用后补号**：第二遍拼接文本时，`joinTextBlocks` 把引用里首次出现的 URL 登记进同一个 `SourceRegistry`；
3. **同一 URL 只占一个编号**：重复出现复用同一个 `Source` 对象；
4. **占位值可替换、空值才补**：标题可从 URL 占位替换为真标题，站点名可从域名替换为服务端站点名；日期、摘要、图标只在空值时补齐。

这也解释了 `sources` 与 `searchResults` 的差异：`sources` 可能包含只被正文引用、没出现在搜索结果里的页面；`searchResults` 只统计搜索命中。

## 5. 一次流式增量的完整时序

1. **SSE 事件进入**：`streamReply` 逐事件调用 `applyEvent`。文本/思考增量会替换 `blocks` 数组与对应块对象，引用增量追加 `citations`。
2. **rAF 批量写回**：同一帧内的多次增量只 `flush` 一次；`updateReply` 用新对象替换 `sessionCache` 中的消息，保留分支指针。
3. **组件收到新 props**：`SessionView` 传 `streaming`，`MessageList` 判断该消息是否仍在 `pending/streaming`，`AssistantMessage` 的 `message` prop 更新。
4. **`raw` 重算**：`message()` 返回新消息对象，`buildReplyView` 重新执行推导（索引结果、登记来源、生成时间线），得到全新的 `steps / answer / sources / searchResults`。
5. **来源比较**：`watch(raw)` 逐字段比较旧 `sources` 与新 `sources`；没有变化就保留旧数组。
6. **`view` 组合**：`view` computed 返回 `raw` 或 `{ ...raw, sources: 旧数组 }`。
7. **下游更新**：
   - `ReplyArea` 用 `steps` 重绘时间线；
   - 正文 `MarkdownContent` 收到 `answer.markdown` 与稳定 `sources`，由节流器决定何时重解析；
   - 搜索行/底部汇总按 `step.results` / `searchResults` 更新。
8. **收尾**：`settleReply` 把状态落到 `done/stopped/error`，`streaming` 变 `false`，`AssistantMessage` 才计算 `describeReply` 提示；思考区标题从“正在思考/搜索”切到用时或“已停止”。

注意：即使只改 `usage`、`status` 这类 `buildReplyView` 不读的字段，只要消息对象被替换，`raw` 仍会重算——响应式依赖停在 `props.message` 这一层，`buildReplyView` 内部只读 `blocks` 并不能阻止这次重算。

## 6. 下游消费矩阵

| `ReplyView` 字段 | 消费点 | 行为 |
|---|---|---|
| `steps` | [`ReplyArea.vue`](../src/components/messages/ReplyArea.vue) | 按 `type` 渲染思考、前置说明、搜索、打开、查找、阅读链接 |
| `steps` | `getAreaTitle()` / `getTotalThinkingSeconds()` | 折叠区标题、思考用时；`ReplyArea` 流式期间每秒刷新 `now` |
| `answer` | `AssistantMessage.vue` | `refused` 时置空；否则作为正文 |
| `answer.markdown` | `MarkdownContent` | 解析 Markdown 与引用角标 |
| `answer.text` | `AssistantMessage.copyText` | 复制纯文本，不含 `[citation:N]` |
| `sources` | 正文与前置说明的 `MarkdownContent` | `[citation:N]` → `CitationNode.source` |
| `sources` | `ReplyArea.openAllPages` | 按打开网页的 URL 过滤来源，供“查看全部” |
| `searchResults` | 底部汇总按钮、`SiteThumbnails` | 流式结束后展示本轮搜索命中数与前 4 个站点图标 |
| `searchResults` | `ui.toggleSearchPanel` | 打开“搜索结果”面板 |
| `step.results` | 搜索行、`ui.toggleSearchPanel` | 每轮搜索单独打开来源面板 |

> `AssistantMessage.hasResponse` 取 `copyText !== ''`，包含模板答复与错误提示，不等于 `view.answer !== null`；`ReplyArea` 会把该值显式传给 `getAreaTitle`，所以“已有正文”的判定不能只看 `answer`。

`message` 本身还驱动：`thinking` 开关、`stopReason === 'refusal'`、`notice`、`canContinueReply`、重新生成/续写按钮。这些不属于 `useReplyView`，但和视图同处一个组件，排障时要一起看。

## 7. 引用角标链路

```mermaid
flowchart LR
  A["joinTextBlocks：块尾插入 [citation:N]"] --> B["answer.markdown"]
  B --> C["MarkdownContent：按渲染耗时节流"]
  C --> D["toMdAst：index → Source"]
  D --> E["CitationNode"]
  E --> F["CitationLink：显示编号 + 悬浮 SourceCard"]
  F --> G["点击打开 source.url"]
```

细节：

- **插入位置**：服务端在挂过引用的文本后另起新块，引用位置即块尾；块尾空白仍留在原块里，所以角标插在 `trimEnd()` 之后、原始尾部空白之前。
- **同块去重**：同一块里同一 URL 只插一个角标（按 `Source.index` 去重）。
- **找不到来源**：`toMdAst` 里 `sourcesByIndex.get(index)` 为空时返回空字符串，角标直接从正文消失。
- **哪些 Markdown 会解析引用**：
  - 正文：传 `:sources="view.sources"`；
  - 前置说明：传 `:sources="view.sources"`；
  - 思考内容：不传 `sources`，且 `disable-link`，不会解析角标；
  - 模板答复：来自 `describeReply`，不传 `sources`。
- **复制**：使用 `answer.text`（原始文本），不会把 `[citation:N]` 复制进去。
- **来源稳定性**：`Source` 对象引用稳定时，`CitationLink` 的 `source` prop 不变，悬浮卡片不会因无意义的数组替换而刷新。

## 8. 搜索面板链路

### 8.1 三个入口

| 入口 | 触发点 | `entry` | 传入来源 |
|---|---|---|---|
| 单轮搜索 | `ReplyArea` 搜索行 | `${message.id}-search-${step.key}` | `step.results` |
| 底部汇总 | `AssistantMessage` 汇总按钮 | `${message.id}-summary` | `view.searchResults` |
| 打开网页“查看全部” | `ReplyArea` 超过 5 个页面时 | `${message.id}-open-${step.pages[0]?.id ?? ''}` | `view.sources` 按 URL 过滤 |

### 8.2 状态流

1. `AssistantMessage` / `ReplyArea` 调 `ui.toggleSearchPanel(entry, sources)`；
2. `ui.searchPanelEntry` 记录当前入口，`ui.searchPanelSources` 记录来源数组（都是 `shallowRef`）；
3. 同一入口再次点击 → 关闭并清空；换入口 → 替换入口与内容；
4. `App.vue` 挂载全局 `SearchPanel`，`SearchPanel` 读 `ui.searchPanelSources` 渲染 `SourceCard`；
5. 切换会话时 `App.vue` 监听 `session.activeId` 调 `closeSearchPanel()`。

### 8.3 快照语义

`searchPanelSources` 保存的是**打开面板那一刻的数组引用**。流式期间 `buildReplyView` 每次都会创建新的 `steps` / `results` 数组，旧数组不会被原地更新，所以：

- 面板打开后继续到达的新来源不会自动出现；
- 关闭再打开（或点击同一入口两次）可刷新到最新数组；
- 底部汇总按钮只在 `!streaming` 时出现，通常不受影响；
- 单轮搜索可能流式期间就满足 `status !== 'wip' && results.length > 0`，此时打开面板会看到快照。

## 9. 边界与异常

| 场景 | 行为 |
|---|---|
| 安全拒绝（`stopReason === 'refusal'`） | `settleReply` 丢弃思考/正文块，只留工具块；`AssistantMessage` 隐藏 `ReplyArea`，`answer` 为 `null`，由 `describeReply` 展示模板/拒绝文案 |
| 只有模板文本 | `buildReplyView` 跳过模板块，`answer` 为 `null`；模板由 `notice` 以正文样式展示 |
| 出错/被停止 | 缺少结果时 `streaming=false` 会把工具步骤判成 `failed`；标题回退到“已停止”；错误文案由 `describeReply` 处理 |
| `read_link` 没有可展示 URL | 仍用于请求，但不生成链接行；跳过发生在 `flushPreamble` 之前，不会打断前面的正文 |
| `read_link` 完成/失败 | 整步隐藏，原始结果仍在 `reply.blocks` 中用于后续请求 |
| 空思考块 | 不单独立步骤；若已有相邻思考步骤，仍会并入 |
| 模板块夹在思考块之间 | 模板跳过发生在思考断开逻辑之前，因此不打断合并（当前实现） |
| 分支切换/重新生成 | 可见消息集合变化，按 `message.id` 重新挂载组件；新消息实例从零开始缓存 |
| 续写 | 复用原消息 id，`updateReply` 替换消息对象；`useReplyView` 在同一组件实例内重算 |
| 导入历史缺少思考时间 | `getTotalThinkingSeconds` 返回 `null`，标题回退到 `thinkingSwitch` |
| 来源元数据不完整 | `SourceRegistry.add` 先以 URL/域名占位，后续搜索结果补齐标题、站点名、摘要、图标 |
| `open_page` 的 URL 不在来源表 | “查看全部”过滤结果为空；该 URL 需要先由搜索命中或正文引用登记 |
| 仅有正文引用、没有搜索 | `sources` 仍会包含引用页；`searchResults` 为空，不显示底部汇总 |

## 10. 性能与维护要点

### 10.1 复杂度

- `buildReplyView`：对 `blocks` 做三次线性遍历（索引结果、登记来源、生成时间线），引用登记走 `Map`；整体近似线性（搜索去重是小数组上的线性扫描）。
- `searchResults.includes(source)` 与 `target.results.includes(source)` 是小数组上的线性去重，搜索结果数量通常有限。
- 上游 rAF 把同一帧的增量合并成一次消息替换；下游 Markdown 解析再按渲染耗时二次节流。
- `sameSource` 每次更新遍历全部来源；来源数量通常是个位数到几十，成本可忽略。

### 10.2 引用稳定的边界

`useReplyView` 只稳定 `sources` 数组：

- `view` 对象本身不稳定：来源未变时仍会返回 `{ ...raw, sources }` 新对象；
- `steps` / `answer` / `searchResults` 不复用旧值：始终来自最新 `raw`，每次重算都是新对象；
- `Source` 对象不会被 `useReplyView` 改写：`buildReplyView` 每次新建对象，消费者按约定只读。

如果将来要减少 `ReplyArea` 的 prop 更新，可以再包一层 `shallowRef` 或对 `steps` 做结构比较，但那是另一个优化，不属于当前实现。

### 10.3 修改指南

| 要改什么 | 需要同步的位置 |
|---|---|
| `Source` 增加字段 | `Source` 类型、`SourceRegistry.add` 的补齐逻辑、`sameSource` 比较、`SourceCard` / `CitationLink` 展示 |
| 新增步骤类型 | `Step` 联合类型、`buildReplyView` 分支、`ReplyArea` 模板与 `stepKey`、`view.test.ts` |
| 修改引用标记格式 | `joinTextBlocks` 的插入、`parse.ts` 的正则、`view.test.ts` 与 Markdown 相关断言 |
| 修改来源编号顺序 | `buildReplyView` 第一遍登记顺序、`SourceRegistry`、`view.test.ts` |
| 修改搜索面板入口 key | `AssistantMessage.summaryEntry`、`ReplyArea.searchEntry/openAllPages`、`ui.test.ts` |

### 10.4 测试覆盖

- `useReplyView` 没有专门的单测（项目不写组件测试，组合式函数也未单独覆盖）；
- `buildReplyView` 由 [`view.test.ts`](../src/services/chat/view.test.ts) 覆盖：思考进时间线、引用编号、搜索聚合、`wip/failed`、模板过滤；
- 引用解析由 Markdown 相关测试覆盖；
- 面板状态由 [`ui.test.ts`](../src/stores/ui.test.ts) 覆盖；
- 涉及 UI 的改动仍按项目约定跑无头 Chrome 断言与手工 smoke。

## 11. 关键文件索引

| 文件 | 读它时关注什么 |
|---|---|
| [`useReplyView.ts`](../src/components/messages/useReplyView.ts) | `raw` / `sources` / `watch` / 最终 `computed` 的四段式 |
| [`view.ts`](../src/services/chat/view.ts) | 两阶段推导、`SourceRegistry`、`joinTextBlocks`、步骤合并 |
| [`types.ts`](../src/services/chat/types.ts) | `AssistantMessage`、`ReplyBlock`、`ThinkingPart`、`TextPart` |
| [`reply.ts`](../src/services/chat/reply.ts) | `applyEvent` / `settleReply` 如何更新 blocks 与状态 |
| [`stream.ts`](../src/stores/stream.ts) | SSE 消费、rAF flush、`updateReply`、收尾落盘 |
| [`AssistantMessage.vue`](../src/components/messages/AssistantMessage.vue) | `useReplyView` 调用、正文/模板/错误/汇总按钮 |
| [`ReplyArea.vue`](../src/components/messages/ReplyArea.vue) | 步骤渲染、搜索面板、打开网页“查看全部” |
| [`MarkdownContent.vue`](../src/components/markdown/MarkdownContent.vue) | 节流与 AST 计算 |
| [`parse.ts`](../src/services/markdown/parse.ts) | `[citation:N]` 替换与降级 |
| [`ui.ts`](../src/stores/ui.ts) | 搜索面板状态与入口切换 |
| [`SearchPanel.vue`](../src/components/search/SearchPanel.vue) | 面板渲染与关闭 |

## 12. 结论

1. **纯函数 + 缓存壳**：`buildReplyView` 负责所有推导，`useReplyView` 只负责来源数组的身份稳定。
2. **稳定来源是性能关键**：它让 Markdown 的节流真正生效，避免每帧因 `sources` 新数组而重解析引用。
3. **其余字段不缓存**：`steps`、`answer`、`searchResults` 永远取最新 `raw`，所以流式内容不会滞后。
4. **编号分两阶段**：工具来源先编号，正文引用在拼接时补号；`sources` 是全集，`searchResults` 只含搜索命中。
5. **下游一分为四**：时间线走 `ReplyArea`，正文走 `MarkdownContent`，引用角标走 `parse.ts`，搜索面板走 `ui.searchPanelSources`；排障时按这四条路径分别定位。


---

# 从 Vue3 框架层面说明下缓存原理

# 从 Vue 3 框架层面看 `useReplyView` 的缓存

以项目使用的 Vue 3.5 为例，`useReplyView` 里其实有**两层缓存**，需要先分开看：

| 缓存层 | 实现 | 缓存内容 | 失效条件 |
|---|---|---|---|
| Vue computed 缓存 | `ComputedRefImpl` + 内部 `ReactiveEffect` | `raw` / `view` 的 `_value` | 依赖的 ref/computed 触发 |
| 应用层引用缓存 | `shallowRef` + `watch` | `sources` 数组引用 | 逐字段比较发现来源变化 |

`view` 每帧都打印日志，不代表第二层缓存失效；它只说明第一层的 `raw` 被重新计算了。

## 1. 依赖图

```mermaid
flowchart LR
  M["props.message"] --> R["raw computed"]
  S["props.streaming"] --> R
  R --> W["watch(raw)"]
  W -->|"来源变化时"| SR["sources shallowRef"]
  R --> V["view computed"]
  SR --> V
  V --> RE["组件 render effect"]
```

Vue 的响应式系统围绕 `track` / `trigger`：

- 读取响应式数据时，当前活动的 `ReactiveEffect` 会被收集进 `Dep`；
- 数据变化时，`Dep` 触发，把依赖它的 effect 加入调度队列；
- `computed`、`watch`、组件渲染本质上都是不同形态的 effect。

## 2. `computed` 的缓存：值级别

`raw` 和 `view` 都是 `ComputedRefImpl`，内部各有一个 `ReactiveEffect`，并保存 `_value`：

```ts
const raw = computed(() => buildReplyView(message(), streaming()))
const view = computed(() => {
  const result = raw.value.sources === sources.value
    ? raw.value
    : { ...raw.value, sources: sources.value }
  return result
})
```

框架行为：

1. **懒执行**：创建 `computed` 不会立即执行 getter；第一次读取 `.value` 才运行。
2. **值缓存**：读取后把结果存进 `_value`；依赖没变时，多次读取直接返回同一个值，不会重复执行 getter。
3. **依赖失效**：依赖变化时，Vue 通过 computed 的 scheduler 把它标记为 dirty（3.4+ 用 dirty level / version 做优化），并通知它的订阅者。
4. **下次读取才重算**：dirty 的 computed 在下一次 `.value` 被读取时重新执行 effect；如果没人读，它可以一直不重算。
5. **不深比较**：Vue 只按引用/`Object.is` 判断值是否变化，不会比较 `steps`、`sources` 的深层内容。

对应到这里：

- `raw` 的依赖是 `props.message` 与 `props.streaming`。流式期间消息对象被替换 → `raw` dirty → 下一次被读时重新 `buildReplyView`。
- `view` 的依赖是 `raw` 和 `sources`。任一变化 → `view` dirty。
- `watch(raw)` 和组件渲染都会读 `raw`；因为 computed 缓存，`buildReplyView` 一次失效只执行一次，不会因为“watch 读一次、render 再读一次”而跑两遍。

### 为什么 `view` 每次都是新对象

`buildReplyView` 每次返回新对象；`view` 无论走哪个分支：

- 来源变了：返回 `raw`，而 `raw` 本身是新的；
- 来源没变：返回 `{ ...raw, sources: 旧数组 }`，也是新对象。

所以 `view` 作为 computed 有“值缓存”，但没有“跨更新稳定的对象身份”。这是有意的：`steps`、`answer` 必须实时更新，只有 `sources` 需要稳定。

## 3. `shallowRef`：引用级别

```ts
const sources = shallowRef<Source[]>(raw.value.sources)
```

`shallowRef` 和 `ref` 的关键区别：

- `ref(object)` 会把对象转成响应式代理（`toReactive`），深层读写都能被追踪；
- `shallowRef(object)` 只把 `.value` 当成一个整体，内部对象不做代理。

因此：

- `sources.value` 的读取会被 `view` 收集；
- 只有给 `sources.value` **重新赋值**才会触发 `view`；
- `sources.value.push(...)`、修改数组元素、修改 `Source` 字段都不会触发。

这就是为什么 `watch` 里必须显式比较后再 `sources.value = next.sources`，而不是原地改数组。

`shallowRef` 的 setter 还会用 `hasChanged`（`Object.is`）判断是否真的发生变化；给同一个数组再赋一次值不会触发。代码只在来源变化时赋新数组，所以是精确触发。

## 4. `watch`：调度级别，不是缓存容器

```ts
watch(raw, (next) => {
  const previous = sources.value
  if (/* 长度或字段变化 */) {
    sources.value = next.sources
  }
})
```

`watch(raw, cb)` 内部会创建一个带 scheduler 的 `ReactiveEffect`：

1. 依赖 `raw` 变化；
2. scheduler 把 job 放入调度队列（默认 `flush: 'pre'`）；
3. job 执行 `effect.run()`，读取最新的 `raw.value`；
4. 用 `hasChanged` 比较新旧值，变化则调用回调。

框架层面的几个点：

- **它不是 computed**：没有对外暴露的缓存值，只负责执行副作用。
- **默认 `pre` flush**：在组件重新渲染之前运行。所以正常渲染读到 `view.sources` 时，来源比较已经完成。
- **job 去重**：同一轮 flush 内多次触发只会跑一次；如果一帧内多次替换消息，`watch` 只拿最后一次 `raw` 比较。
- **默认不 immediate**：首次创建不会执行回调；初始 `sources` 是手动从 `raw.value.sources` 取的。
- **自动清理**：`useReplyView` 在组件 `setup` 中调用，`watch` 和 `computed` 都挂在组件的 effect scope 上，卸载时自动停止。

`watch` 里的 `sameSource` 是应用层的“结构相等”实现。Vue 不会替你做这件事，因为 `buildReplyView` 每次都创建新的 `Source` 对象；如果只比较引用，每次都会认为来源变了，`sources` 就没有稳定可言。

## 5. 一次更新的调度顺序

以流式一帧为例：

1. `stream.ts` 的 rAF flush 替换 `sessionCache` 中的消息对象；
2. 消息 prop 变化 → `raw` 依赖触发，`raw` 标记 dirty；
3. `watch(raw)` 的 job 进入 pre 队列；组件 render effect 进入渲染队列；
4. **pre flush**：`watch` job 读取 `raw` → `buildReplyView` 执行一次；比较来源；
5. 若来源变化：`sources.value = next.sources` → `view` 再标记 dirty；
6. **组件渲染**：读取 `view` → 若 dirty 则计算一次；返回 `raw` 或浅拷贝；
7. `MarkdownContent` 的 `ast` computed 读取 `throttled.value` 与 `props.sources`；只有二者之一变化才重算；
8. **post flush**：DOM 更新后的回调（本链路没有关键逻辑）。

这解释了两个现象：

- **`view` 的日志每帧都打**：第 6 步每次 raw 失效都会重新计算 `view`。
- **`sources` 大多时候稳定**：第 4 步比较通过，不执行第 5 步；`MarkdownContent` 的 `ast` 不会因为来源数组被替换而重算。

如果某次 `view` 日志打了两次，通常是因为在 pre flush 之前有代码同步读取了 `view`：第一次读到旧 `sources`，pre flush 更新 `sources` 后 `view` 再失效，渲染时又算一次。正常模板渲染不会出现这种情况。

## 6. 当前数据流对 Vue 响应式的依赖

这一点很关键：`sessionCache` 是 `shallowRef`，session/message 都是普通对象；组件 props 是 `shallowReactive`。

所以 `buildReplyView` 虽然读了 `reply.blocks`，**并不会建立对 block 字段的深层依赖**。`raw` 能重算，是因为上游每次 `updateReply` 都替换了 `message` 对象，`props.message` 这个属性变化了。

这意味着：

- 当前 `stream.ts` 的“不可变替换”是这套缓存能工作的前提；
- 如果有人在原地 `message.blocks.push(...)` 或修改 `block.text`，`raw` 不一定会重算；
- 如果哪天把 `sessionCache` 改成深层 `ref`，依赖粒度会变化，`buildReplyView` 可能对 blocks 内部也建立依赖，需要重新评估性能与触发频率。

## 7. 框架层面的结论

1. **Vue 的 computed 缓存解决“重复读取”**：同一个依赖版本内，`raw` / `view` 只算一次，多个消费者共享结果。
2. **Vue 不解决“结构相等”**：`buildReplyView` 每次返回新对象，Vue 只会认为值变了；`sameSource` 是应用层补的结构比较。
3. **`shallowRef` + `watch` 是“保留旧引用”的标准手法**：computed 没有直接访问上一次值的机制，需要外部 ref 保存，再在 watch 里决定是否替换。
4. **调度顺序保证渲染一致性**：pre watcher 先比较来源，render 再读 `view`，所以模板拿到的 `view.sources` 是本次更新后的稳定版本。
5. **缓存的是“来源数组引用”，不是 `view` 对象**：`view` 每次 raw 失效都会重建；只有 `view.sources` 在来源未变时保持同一引用。

需要的话，我可以把这一节按“Vue 3 框架层”补进 [useReplyView-pipeline.md](<E:/Harness/chat-demo-vue3/docs/useReplyView-pipeline.md#L104>) 的 §3.5，作为对现有应用层说明的补充。
