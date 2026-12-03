/*
 * API Typing
 * */

// 对话模型
export type ChatModel = 'deepseek-flash' | 'deepseek-v4-pro'

// 结束原因
export const STOP_REASON = {
  EndTurn: 'end_turn',
  MaxTokens: 'max_tokens',
  ToolUse: 'tool_use',
  // 拒绝
  Refusal: 'refusal',
} as const

// 服务端工具调用块-类型
export const SERVER_TOOL_BLOCK_TYPE = {
  // 服务端工具调用块
  ServerToolUse: 'server_tool_use',
  // WebSearch 工具结果
  WebSearchToolResult: 'web_search_tool_result',
  // WebFetch 工具结果
  WebFetchToolResult: 'web_fetch_tool_result',
} as const

// 服务端识别调用所属联网能力用的 kind，区分文字搜索、图搜及边想边搜
export const SERVER_TOOL_KIND = {
  Search: 'search',
  DeepSearch: 'deep_search',
  ReadLink: 'read_link',
  ImageSearch: 'image_search',
  DeepImageSearch: 'deep_image_search',
} as const

export type ServerToolKind = (typeof SERVER_TOOL_KIND)[keyof typeof SERVER_TOOL_KIND]

// Web 工具结果块 `content` 类型
export const WEB_TOOL_RESULT_BLOCK_CONTENT_TYPE = {
  // WebSearch 结果类型
  WebSearchResult: 'web_search_result',
  // WebSearch具错误类型
  WebSearchToolResultError: 'web_search_tool_result_error',
  // WebFetch 结果类型
  WebFetchResult: 'web_fetch_result',
  // WebFetch 错误类型
  WebFetchToolResultError: 'web_fetch_tool_result_error',
} as const

// 服务端工具调用输入-类型
export const SERVER_TOOL_INPUT_ACTION = {
  Search: 'search',
  OpenPage: 'open_page',
  FindInPage: 'find_in_page',
  ReadLink: 'read_link',
} as const

/**
 * 服务端工具调用输入
 * - server_tool_use 的四种动作
 * - input 结构由 action 决定
 */
export type ServerToolInput =
  | { action: typeof SERVER_TOOL_INPUT_ACTION.Search; query?: string; queries: string[] }
  | { action: typeof SERVER_TOOL_INPUT_ACTION.OpenPage; url: string }
  // 找不到关联页面时 url 为空串
  | { action: typeof SERVER_TOOL_INPUT_ACTION.FindInPage; url: string; pattern: string }
  | { action: typeof SERVER_TOOL_INPUT_ACTION.ReadLink; url: string }

/**
 * 正文引用
 * - 服务端把模型的引用标记还原为来源，挂在对应文本块上
 */
export class TextCitation {
  // 固定为 'web_search_result_location'
  readonly type = 'web_search_result_location'
  // 来源页面地址
  url: string
  // 查不到标题时为 null
  title: string | null
  // 当前文本块截至该引用处的全部正文（去除首尾空白）
  cited_text: string
  // 恒为空串
  readonly encrypted_index: string

  constructor(_: TextCitation) {
    const { url, title, cited_text, encrypted_index } = { ..._ }
    this.url = url
    this.title = title
    this.cited_text = cited_text
    this.encrypted_index = encrypted_index
  }

  static from<T extends TextCitation>(list: Array<T>) {
    if (!list?.length) return []
    return list.map((_) => new this(_))
  }
}

/**
 * 服务端工具调用块
 * - 原子下发，content_block_start 即携带完整 input
 */
export class ServerToolUseBlock {
  // 固定为 'server_tool_use'
  readonly type: 'server_tool_use' = SERVER_TOOL_BLOCK_TYPE.ServerToolUse
  // srvtoolu_{s|ds|rl|is|dis}_{序号}_{32 位 hex}
  id: string
  // 文字搜索与图搜均为 deepseek_web_search；read_link 为 deepseek_read_url */
  name: 'deepseek_web_search' | 'deepseek_read_url'
  // 工具输入，结构由 action 决定
  input: ServerToolInput
  // 调用来源；当前只有 direct
  caller: { type: 'direct' }
  // 搜索能力细分，用于展示与合并
  kind: ServerToolKind

  constructor(_: ServerToolUseBlock) {
    const { id, name, input, caller, kind } = { ..._ }
    this.id = id
    this.name = name
    this.input = input
    this.caller = caller
    this.kind = kind
  }
}

/**
 * WebSearch 结果
 */
export class WebSearchResult {
  // 固定为 'web_search_result'
  readonly type: 'web_search_result' = WEB_TOOL_RESULT_BLOCK_CONTENT_TYPE.WebSearchResult
  // 结果标题
  title: string
  // 结果页面地址
  url: string
  // 图搜召回的原站图片地址，可能缺省；仅保存，当前不展示图片
  image_url?: string
  // 可直接展示的网页摘要
  snippet: string
  // 站点图标 URL；无法取得注册域名时为 null
  site_icon: string | null
  // 站点名称
  site_name: string | null
  // 搜索摘要经 AES-256-GCM 加密后的 Base64，客户端无法解密展示
  encrypted_content: string
  // 发布时间（RFC 3339 UTC 时间）
  page_age: string | null

  constructor(_: WebSearchResult) {
    const { title, url, image_url, snippet, site_icon, site_name, encrypted_content, page_age } = { ..._ }
    this.title = title
    this.url = url
    this.image_url = image_url
    this.snippet = snippet
    this.site_icon = site_icon
    this.site_name = site_name
    this.encrypted_content = encrypted_content
    this.page_age = page_age
  }
}

// WebSearch 工具错误
export type WebSearchToolResultError = {
  // 固定为 'web_search_tool_result_error'
  type: typeof WEB_TOOL_RESULT_BLOCK_CONTENT_TYPE.WebSearchToolResultError
  // 错误码，当前只有 'unavailable'
  error_code: 'unavailable'
}

/**
 * WebSearch 工具结果
 */
export class WebSearchToolResultBlock {
  // 固定为 'web_search_tool_result'
  readonly type: 'web_search_tool_result' = SERVER_TOOL_BLOCK_TYPE.WebSearchToolResult
  /// 对应的 server_tool_use id
  tool_use_id: string
  // 成功且无可见结果时为 []；失败时为只含一个错误项的数组
  content: (WebSearchResult | WebSearchToolResultError)[]
  // 搜索能力
  kind: 'search' | 'deep_search' | 'image_search' | 'deep_image_search'

  constructor(_: WebSearchToolResultBlock) {
    const { tool_use_id, content, kind } = { ..._ }
    this.tool_use_id = tool_use_id
    this.content = content
    this.kind = kind
  }
}

/**
 * WebFetch 结果
 */
export class WebFetchResult {
  // 固定为 'web_fetch_result'
  readonly type: 'web_fetch_result' = WEB_TOOL_RESULT_BLOCK_CONTENT_TYPE.WebFetchResult
  // 实际抓取的页面地址
  url: string
  // 抓取到的文档
  content: {
    // 文档类型，当前只有 document
    type: 'document'
    //* read_link / deep_search 均为空串；阅读链接的页面加密在结果块的 signature 中
    source: { type: 'text'; media_type: 'text/plain'; data: string }
    // 页面标题，取不到时为 null
    title: string | null
  }
  // 阅读链接发布时间（RFC 3339 ISO 时间格式）
  published_at: string | null

  constructor(_: WebFetchResult) {
    const { url, content, published_at } = { ..._ }
    this.url = url
    this.content = content
    this.published_at = published_at
  }
}

// WebFetch 工具错误
export type WebFetchToolResultError = {
  // 固定为 'web_fetch_tool_result_error'
  type: typeof WEB_TOOL_RESULT_BLOCK_CONTENT_TYPE.WebFetchToolResultError
  // 'url_not_accessible' 抓取失败；'url_not_allowed' 被拦截；'unavailable' 服务异常或未完成就结束
  error_code: 'url_not_accessible' | 'url_not_allowed' | 'unavailable'
}

// WebFetch 工具结果
export class WebFetchToolResultBlock {
  // 固定为 'web_fetch_tool_result'
  readonly type: 'web_fetch_tool_result' = SERVER_TOOL_BLOCK_TYPE.WebFetchToolResult
  // 对应的 `server_tool_use` id
  tool_use_id: string
  // 抓取结果或错误
  content: WebFetchResult | WebFetchToolResultError
  // 阅读链接或边想边搜
  kind: 'read_link' | 'deep_search'
  // 仅 read_link 成功时返回的加密页面，多轮请求原样回传；失败及 deep_search 不返回
  signature?: string

  constructor(_: WebFetchToolResultBlock) {
    const { tool_use_id, content, kind, signature } = { ..._ }
    this.tool_use_id = tool_use_id
    this.content = content
    this.kind = kind
    this.signature = signature
  }
}

// 服务端工具调用块
export type ServerToolBlock = ServerToolUseBlock | WebSearchToolResultBlock | WebFetchToolResultBlock

// ---------- 响应：流式事件 ----------

// 结束原因
export type StopReason = (typeof STOP_REASON)[keyof typeof STOP_REASON]

// 结束详情
export type StopDetails = {
  // 固定为拒绝
  type: 'refusal'
  // 服务端拒绝分类，当前恒为 null
  readonly category: null
  // 拒绝说明，当前恒为 null
  readonly explanation: null
}

// Token 用量
export type MessageUsage = {
  // 未命中缓存的输入 Token
  input_tokens: number
  // 新建缓存写入的输入 Token
  cache_creation_input_tokens: number
  // 命中缓存的输入 Token
  cache_read_input_tokens: number
  // message_start 中为 0，message_delta 中为全轮累计值
  output_tokens: number
  // 仅当 message_delta 中有对外输出的搜索结果块时出现 */
  server_tool_use?: {
    web_search_requests: number
    tool_search: number
  }
}

// 客户端错误分类
export type ApiErrorKind =
  // 非 2xx 响应
  | 'http'
  // 流中返回的错误帧（如等待生成超时），随后连接关闭
  | 'stream'
  // 请求没有到达服务端（断网、跨域被拦截等）
  | 'network'
  // 流在 message_stop 之前结束
  | 'interrupted'
  // 响应不符合协议（如非 SSE 响应）
  | 'protocol'
