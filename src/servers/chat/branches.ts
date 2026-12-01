import type { Message, Session } from '@/servers/chat/typings.ts'

export type MessageVersions = {
  // 同一父节点下的兄弟消息 id，按创建顺序
  ids: string[]
  // 当前消息在 ids 里的下标
  index: number
}

/**
 * Todo:遍历收集兄弟版本
 * - 版本列表未变化时复用旧对象与索引，避免流式正文更新重绘历史消息
 * @param _
 * @param previous
 */
export function buildMessageVersions(_: Session, previous: ReadonlyMap<string, MessageVersions>): ReadonlyMap<string, MessageVersions> {
  return previous
}

/**
 * 展示内容与请求上下文共用当前选中的分支路径
 * @param session 会话
 */
export function getVisibleMessages(session: Session): Message[] {
  if (session.rootMessageId === undefined) return session.messages

  const byId = new Map(session.messages.map((message) => [message.id, message]))
  const path: Message[] = []
  let id = session.rootMessageId

  while (id) {
    const message = byId.get(id)
    if (!message) break
    path.push(message)
    byId.delete(id)
    id = message.selectedChildId ?? null
  }
  return path
}
