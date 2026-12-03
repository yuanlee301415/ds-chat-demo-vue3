/**
 * 回复视图推导：把 `AssistantMessage.blocks` 转成界面要的时间线、正文与来源。
 *
 * 纯计算，只读内容块——块要原样回传历史，不能在这里改写。
 * 推导分两遍：先登记工具结果里的来源，保证来源编号稳定；再按块顺序生成时间线、前置说明与正文。
 * 流式期间每次内容块变化都会经 `useReplyView` 重算，逻辑需保持线性，不要引入额外全量扫描。
 *
 * @see AssistantMessage
 * @see ReplyBlock
 * @see ReplyArea.vue
 * @see AssistantMessage.vue
 */

import type { ServerToolKind, WebSearchResult, WebSearchToolResultBlock, WebFetchToolResultBlock, TextCitation } from '../api/typings.ts'
import type { AssistantMessage } from './typings.ts'
import { SERVER_TOOL_BLOCK_TYPE, WEB_TOOL_RESULT_BLOCK_CONTENT_TYPE, SERVER_TOOL_KIND, SERVER_TOOL_INPUT_ACTION } from '../api/typings.ts'
import { REPLY_BLOCK_TYPE, ThinkingPart } from './typings.ts'

export type ToolStatus = (typeof TOOL_STATUS)[keyof typeof TOOL_STATUS]

// 工具调用的展示状态
export const TOOL_STATUS = {
  // 等待结果
  Wip: 'wip',
  // 完成
  Done: 'done',
  // 失败
  Failed: 'failed',
} as const

// 思考与工具步骤-`type`
const STEP_TYPE = {
  // 说明文字
  Text: 'text',
  // 搜索网页
  Search: 'search',
  // 打开网页
  Open: 'open',
  // 页内查找
  Find: 'find',
  // 阅读步骤
  ReadLink: 'read_link',
  // 思考步骤
  Thinking: 'thinking',
} as const

/**
 * 正文可引用的来源
 * - 同一 URL 在整条回复里只保留一个对象、一个编号
 * - 来源可能来自搜索结果、边想边搜抓取的页面，或正文引用里首次出现的 URL
 */
export class Source {
  // 页面地址
  url: string
  // 页面标题；缺失时用地址
  title: string
  // 优先使用服务端站点名，没有时使用域名（去掉 www.）
  siteName: string
  // 站点图标地址
  siteIcon: string | null
  // 搜索结果为 RFC 3339(ISO 时间格式)，阅读链接为爬虫提取的原始日期
  publishedAt: string | null
  // 明文摘要与站点图标
  snippet: string | null
  // 引用角标与搜索结果列表上的编号，从 1 开始
  index: number

  constructor(_: Source) {
    const { url, title, siteName, siteIcon, publishedAt, snippet, index } = { ..._ }
    this.url = url
    this.title = title
    this.siteName = siteName
    this.siteIcon = siteIcon
    this.publishedAt = publishedAt
    this.snippet = snippet
    this.index = index
  }

  static from<T extends Source>(list: Array<T>) {
    if (!list?.length) return []
    return list.map((_) => new this(_))
  }
}

/**
 * 浏览过的网页
 */
export class PageItem {
  // 对应的 server_tool_use id
  id: string
  // 页面地址
  url: string
  // 页面标题
  title: string
  // 步骤状态
  status: ToolStatus

  constructor(_: PageItem) {
    const { id, url, title, status } = { ..._ }
    this.id = id
    this.url = url
    this.title = title
    this.status = status
  }

  static from<T extends PageItem>(list: Array<T>) {
    if (list?.length) return []
    return list.map((_) => new this(_))
  }
}

/**
 * 工具调用前输出的说明文字
 */
export class PreambleStep {
  // 步骤类型
  readonly type: 'text' = STEP_TYPE.Text
  // 说明文字的步骤标识，取首块下标
  key: string
  // 说明文字的 markdown（已处理引用角标）
  markdown: string

  constructor(_: PreambleStep) {
    const { key, markdown } = { ..._ }
    this.key = key
    this.markdown = markdown
  }
}

/**
 * 思考步骤
 */
export class ThinkingStep {
  // 步骤类型
  readonly type: 'thinking' = STEP_TYPE.Thinking
  // 合并后的思考步骤标识，取首块下标
  key: string
  // 相邻的思考块合并到这里
  blocks: ThinkingPart[]

  constructor(_: ThinkingStep) {
    const { key, blocks } = { ..._ }
    this.key = key
    this.blocks = ThinkingPart.from(blocks)
  }
}

/**
 * 阅读步骤
 */
export class ReadLinkStep {
  // 步骤类型
  readonly type: 'read_link' = STEP_TYPE.ReadLink
  // 正在阅读的链接；结束后该步骤不再展示
  links: PageItem[]

  constructor(_: ReadLinkStep) {
    this.links = PageItem.from(_?.links)
  }
}

/**
 * 页内查找步骤
 */
export class FindStep {
  // 步骤类型
  readonly type: 'find' = STEP_TYPE.Find
  // 页内查找的模式与状态
  patterns: { id: string; pattern: string; status: ToolStatus }[]

  constructor(_: FindStep) {
    this.patterns = _?.patterns
  }
}

/**
 * 打开网页步骤
 */
export class OpenStep {
  // 步骤类型
  readonly type: 'open' = STEP_TYPE.Open
  // 本轮打开过的网页，按到达顺序合并
  pages: PageItem[]

  constructor(_: OpenStep) {
    this.pages = PageItem.from(_?.pages)
  }
}

/**
 * 搜索步骤
 */
export class SearchStep {
  // 步骤类型
  readonly type: 'search' = STEP_TYPE.Search
  // 该步骤首次调用的 ID，空查询的图搜也有稳定标识
  key: string
  // 搜索能力细分
  kind: ServerToolKind
  // 本轮搜索词（合并后）
  queries: string[]
  // 命中的网页
  results: Source[]
  // 进行中 / 完成 / 失败
  status: ToolStatus

  constructor(_: SearchStep) {
    const { key, kind, queries, results, status } = { ..._ }
    this.key = key
    this.kind = kind
    this.queries = queries
    this.results = Source.from(results)
    this.status = status
  }
}

// 思考与工具步骤
export type Step = SearchStep | OpenStep | FindStep | ReadLinkStep | ThinkingStep | PreambleStep

/**
 * `buildReplyView` 的输出契约：步骤、正文、全部来源与搜索结果汇总
 */
export class ReplyView {
  // 思考与工具步骤，按出现顺序
  steps: Step[]
  // 最后一个思考或工具块之后的正文；markdown 里在引用处插入了 [citation:N]
  answer: { markdown: string; text: string } | null
  // 正文引用可指向的全部来源，按编号排列
  sources: Source[]
  // 搜索到的网页（去重），用于底部汇总与搜索结果列表
  searchResults: Source[]

  constructor(_: ReplyView) {
    const { steps, answer, sources, searchResults } = { ..._ }
    this.steps = steps
    this.answer = answer
    this.sources = Source.from(sources)
    this.searchResults = Source.from(searchResults)
  }
}

/**
 * 来源登记表
 * - 同一 URL 只建一个对象、只占一个编号
 * - 编号按首次登记顺序递增。
 * - `list` 的下标 + 1 即 `Source.index`
 * - `byUrl` 负责去重与复用对象。
 */
class SourceRegistry {
  readonly list: Source[] = []
  private byUrl = new Map<string, Source>()

  /**
   * 登记来源并返回稳定对象：首次出现分配编号，重复 URL 复用同一对象并补齐元数据。
   * 标题缺省用 URL，之后拿到真标题会替换；站点名缺省用域名，拿到服务端站点名会替换；
   * 发布时间、摘要、图标只填空值，不覆盖先到的结果
   * @param url
   * @param title
   * @param publishedAt
   * @param metadata 搜索结果的摘要、站点图标与站点名；阅读链接没有这些字段
   */
  add(url: string, title: string | null, publishedAt: string | null, metadata?: Pick<WebSearchResult, 'snippet' | 'site_icon' | 'site_name'>): Source {
    const siteName = metadata?.site_name?.trim() || getSiteName(url)
    const snippet = metadata?.snippet.trim() || null
    const siteIcon = metadata?.site_icon?.trim() || null
    const existing = this.byUrl.get(url)

    if (existing) {
      // 同一网页可能先被打开，或先返回不完整元数据；后续结果补齐，不覆盖已有正文信息
      if (existing.title === url && title) {
        existing.title = title
      }

      if (existing.siteName === getSiteName(url)) {
        existing.siteName = siteName
      }

      existing.publishedAt ||= publishedAt
      existing.snippet ||= snippet
      existing.siteIcon ||= siteIcon

      return existing
    }

    const source: Source = new Source({
      url,
      title: title || url,
      siteName,
      publishedAt,
      snippet,
      siteIcon,
      index: this.list.length + 1,
    })

    this.list.push(source)
    this.byUrl.set(url, source)

    return source
  }
}

// 从 URL 取展示用站点名（去掉 www.）
function getSiteName(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

/**
 * 由工具调用对应的结果块推导步骤状态。
 * 没有结果时看 `streaming`：流式接收中算进行中，否则算失败；搜索错误项、抓取失败都算失败。
 * @param result 工具结果
 * @param streaming 缺少结果时用于区分「仍在进行」与「已结束但失败」
 */
function getStatus(result: WebSearchToolResultBlock | WebFetchToolResultBlock | undefined, streaming: boolean): ToolStatus {
  if (!result) {
    return streaming ? TOOL_STATUS.Wip : TOOL_STATUS.Failed
  }
  if (result.type === SERVER_TOOL_BLOCK_TYPE.WebSearchToolResult) {
    return result.content.some((item) => item.type === WEB_TOOL_RESULT_BLOCK_CONTENT_TYPE.WebSearchToolResultError) ? TOOL_STATUS.Failed : TOOL_STATUS.Done
  }
  return result.content.type === WEB_TOOL_RESULT_BLOCK_CONTENT_TYPE.WebFetchResult ? TOOL_STATUS.Done : TOOL_STATUS.Failed
}

/**
 * 合并同一搜索步骤的多个状态
 * - 进行中优先
 * - 全部失败才是失败
 * - 否则视为完成
 */
function mergeStatus(statuses: ToolStatus[]): ToolStatus {
  return statuses.includes(TOOL_STATUS.Wip) ? TOOL_STATUS.Wip : statuses.every((s) => s === TOOL_STATUS.Failed) ? TOOL_STATUS.Failed : TOOL_STATUS.Done
}

/**
 * 把连续文本块拼成一份 markdown，并把块上的引用登记进来源表。
 * - 服务端在挂过引用的文本后另起新块，引用位置即块尾；块尾空白（含换行）仍留在
 * - 被引用的块里，所以角标插在 `trimEnd` 之后、原始尾部空白之前，避免被换行推走。
 * - 同一块里同一 URL 只插一个角标；`text` 保留未加角标的原文，用于判断是否真的有正文。
 * @param blocks
 * @param registry 全局来源登记表，引用里首次出现的 URL 会在这里补编号
 * @returns markdown 供渲染器替换角标，text 为原始正文
 */
function joinTextBlocks(blocks: { text: string; citations?: TextCitation[] }[], registry: SourceRegistry) {
  let markdown = ''
  let text = ''
  for (const block of blocks) {
    text += block.text
    const indexes = new Set<number>()
    for (const citation of block.citations ?? []) {
      indexes.add(registry.add(citation.url, citation.title, null).index)
    }
    const body = indexes.size > 0 ? block.text.trimEnd() : block.text
    markdown += body
    for (const index of indexes) {
      markdown += `[Citation:${index}]`
    }
    markdown += block.text.slice(body.length)
  }
  return { markdown, text }
}

/**
 * 是否为边想边搜（含图搜）；这类搜索保留轮次边界，只合并相邻的同 kind 调用。
 * */
export function isDeepSearchKind(kind: ServerToolKind) {
  return kind === SERVER_TOOL_KIND.DeepSearch || kind === SERVER_TOOL_KIND.DeepImageSearch
}

/**
 * 把一条助手回复的内容块推导成界面视图：时间线步骤、可渲染正文、全部来源与搜索结果汇总。
 *
 * 纯函数：只读取 `reply.blocks`，不修改内容块。两遍扫描：
 * 1. 先按 `tool_use_id` 索引工具结果，并登记工具结果里的来源；来源编号因此先按工具块的
 *    出现顺序分配，正文引用里首次出现的 URL 在拼接阶段再补号。
 * 2. 再按接收顺序生成时间线：思考与工具调用成为步骤，工具调用前的连续正文收成「前置说明」，
 *    末尾剩余的正文作为回答；服务端模板文本整块跳过。
 *
 * @param reply 助手消息；只读取 blocks
 * @param streaming 回复是否仍在接收：工具结果尚未到达时，据此把步骤标成进行中而非失败
 * @returns 时间线、正文、全部来源与搜索结果；没有正文时 answer 为 null
 * @see AssistantMessage
 * @see ReplyView
 */
export function buildReplyView(reply: AssistantMessage, streaming: boolean): ReplyView {
  const results = new Map<WebSearchToolResultBlock['tool_use_id'] | WebFetchToolResultBlock['tool_use_id'], WebSearchToolResultBlock | WebFetchToolResultBlock>()
  const registry = new SourceRegistry()
  const searchResults: Source[] = []
  const steps: Step[] = []
  const mergedSearch = new Map<ServerToolKind, SearchStep>()

  let mergedThinking: ThinkingStep | null = null
  let pendingText: { index: number; text: string; citations?: TextCitation[] }[] = []

  // 第一遍：按 tool_use_id 索引工具结果，并登记工具结果里的来源。
  // 先登记整条回复的工具来源，保证搜索结果与边想边搜页面的编号先于正文引用。
  for (const block of reply.blocks) {
    if (block.type === REPLY_BLOCK_TYPE.WebSearchToolResult || block.type === REPLY_BLOCK_TYPE.WebFetchToolResult) {
      results.set(block.tool_use_id, block)
    }
  }

  // 来源登记顺序：搜索结果按内容顺序，边想边搜抓取页按工具块顺序；正文引用在第二遍拼接时补号。
  // open_page / read_link / find_in_page 不登记来源；open_page 的「查看全部」依赖 URL 已由搜索命中或引用进入来源表。
  for (const block of reply.blocks) {
    if (block.type !== SERVER_TOOL_BLOCK_TYPE.ServerToolUse) {
      continue
    }
    const result = results.get(block.id)

    if (result?.type === SERVER_TOOL_BLOCK_TYPE.WebSearchToolResult) {
      for (const item of result.content) {
        if (item.type === WEB_TOOL_RESULT_BLOCK_CONTENT_TYPE.WebSearchResult) {
          const source = registry.add(item.url, item.title, item.page_age, item)
          if (!searchResults.includes(source)) {
            searchResults.push(source)
          }
        }
      }
    } else if (result?.type === SERVER_TOOL_BLOCK_TYPE.WebFetchToolResult && result.content.type === WEB_TOOL_RESULT_BLOCK_CONTENT_TYPE.WebFetchResult && block.kind === SERVER_TOOL_KIND.DeepSearch) {
      // 边想边搜抓取的页面可能被正文引用，登记为来源；read_link 的抓取页只服务本次阅读，不进来源表。
      registry.add(result.content.url, result.content.content.title, result.content.published_at)
    }
  }

  // 第二遍：按接收顺序生成时间线。pendingText 暂存尚未归属工具的连续正文，
  // 遇到思考或工具步骤时先 flush 成前置说明，末尾剩下的才是回答。
  reply.blocks.forEach((block, index) => {
    // 模板文本由 describeReply 统一展示，不能混入模型正文或工具步骤前的说明文字。
    // 这里整块跳过；跳过发生在思考合并的断开逻辑之前，因此不会打断相邻思考块的合并。
    if (block.type === REPLY_BLOCK_TYPE.Text && block.isTemplate) {
      return
    }

    if (block.type !== REPLY_BLOCK_TYPE.Thinking) {
      mergedThinking = null
    }

    if (block.type === REPLY_BLOCK_TYPE.Text) {
      pendingText.push({ index, text: block.text, citations: block.citations })
      return
    }

    if (block.type === REPLY_BLOCK_TYPE.Thinking) {
      // 相邻思考块沿用同一个圆点和 Markdown；原始块与签名不变。
      // 空思考不建步骤，避免流式开始时出现没有内容的节点。
      if (mergedThinking) {
        mergedThinking.blocks.push(block)
      } else if (block.thinking) {
        flushPreamble()
        mergedThinking = {
          type: REPLY_BLOCK_TYPE.Thinking,
          key: `${REPLY_BLOCK_TYPE.Thinking}-${index}`,
          blocks: [block],
        }
        steps.push(mergedThinking)
      }
      return
    }

    if (block.type !== REPLY_BLOCK_TYPE.ServerToolUse) {
      return
    }

    const result = results.get(block.id)

    // 只有签名、没有可展示 URL 的 read_link 仍用于请求，但不能生成链接行。
    // 这里在 flushPreamble 之前返回，因此不会打断前面尚未归属工具的正文。
    if (
      block.input.action === SERVER_TOOL_INPUT_ACTION.ReadLink &&
      !block.input.url &&
      !(result?.type === SERVER_TOOL_BLOCK_TYPE.WebFetchToolResult && result?.content.type === WEB_TOOL_RESULT_BLOCK_CONTENT_TYPE.WebFetchResult && result.content.url)
    ) {
      return
    }

    flushPreamble()

    const { kind, input } = block
    const status = getStatus(result, streaming)
    const lastStep = steps.at(-1)

    if (input.action === SERVER_TOOL_INPUT_ACTION.Search) {
      const { queries } = input
      const found =
        result?.type === SERVER_TOOL_BLOCK_TYPE.WebSearchToolResult
          ? result.content.flatMap((item) => (item.type === WEB_TOOL_RESULT_BLOCK_CONTENT_TYPE.WebSearchResult ? [registry.add(item.url, item.title, item.page_age, item)] : []))
          : []

      // 普通搜索在整轮回复内按 kind 聚合到首次出现的位置（mergedSearch）；
      // 边想边搜保留轮次边界，只与紧邻的上一个同 kind 搜索步骤合并。
      const target = isDeepSearchKind(kind) ? (lastStep?.type === STEP_TYPE.Search && lastStep?.kind === kind ? lastStep : null) : mergedSearch.get(kind)

      if (target) {
        // 查询词追加；结果按来源对象身份去重，状态按「进行中优先」合并。
        target.queries.push(...queries)
        target.results.push(...found.filter((source) => !target.results.includes(source)))
        target.status = mergeStatus([target.status, status])
      } else {
        const step = new SearchStep({
          type: STEP_TYPE.Search,
          key: block.id,
          kind,
          queries: [...queries],
          results: found,
          status,
        })
        steps.push(step)
        if (!isDeepSearchKind(kind)) {
          mergedSearch.set(kind, step)
        }
      }
      return
    }

    const fetched = result?.type === SERVER_TOOL_BLOCK_TYPE.WebFetchToolResult ? result.content : null
    const page = new PageItem({
      id: block.id,
      url: input.url || (fetched?.type === WEB_TOOL_RESULT_BLOCK_CONTENT_TYPE.WebFetchResult ? fetched.url : ''),
      title: (fetched?.type === WEB_TOOL_RESULT_BLOCK_CONTENT_TYPE.WebFetchResult ? fetched.content.title : null) || input.url,
      status,
    })

    switch (input.action) {
      // 阅读链接仅展示进行态；成功、失败或中止后隐藏，避免把已读内容伪装成工具步骤；
      // 原始结果仍保留在 reply.blocks 里用于后续请求
      case SERVER_TOOL_INPUT_ACTION.ReadLink: {
        if (status !== TOOL_STATUS.Wip) {
          return
        }
        if (lastStep?.type === STEP_TYPE.ReadLink) {
          lastStep.links.push(page)
        } else {
          steps.push({ type: STEP_TYPE.ReadLink, links: [page] })
        }
        break
      }

      // 相邻的打开网页合并成一个步骤；中间隔了其他步骤就另起
      case SERVER_TOOL_INPUT_ACTION.OpenPage: {
        if (lastStep?.type === STEP_TYPE.Open) {
          lastStep.pages.push(page)
        } else {
          steps.push({ type: STEP_TYPE.Open, pages: [page] })
        }
        break
      }

      // 其余动作是 find_in_page：同样只合并紧邻的页内查找
      default: {
        const item = { id: block.id, pattern: input.pattern, status }
        if (lastStep?.type === STEP_TYPE.Find) {
          lastStep.patterns.push(item)
        } else {
          steps.push({ type: STEP_TYPE.Find, patterns: [item] })
        }
      }
    }
  })

  // 末尾没有被工具/思考消费的正文才是回答；纯模板或空正文时保持 null
  const answer = pendingText.length > 0 ? joinTextBlocks(pendingText, registry) : null

  // 把累积的正文块收成一个「前置说明」步骤；纯空白（没有可见文本）不建步骤
  function flushPreamble() {
    if (pendingText.length === 0) return

    const { markdown } = joinTextBlocks(pendingText, registry)

    if (markdown.trim()) {
      steps.push({ type: STEP_TYPE.Text, key: `text-${pendingText[0]!.index}`, markdown })
    }

    pendingText = []
  }

  return new ReplyView({
    steps,
    answer: answer?.text ? answer : null,
    sources: registry.list,
    searchResults,
  })
}
