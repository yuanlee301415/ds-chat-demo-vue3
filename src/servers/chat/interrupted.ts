import type { Session } from '@/servers/chat/typings.ts'

/**
 * Todo:
 * 把仍处于 `pending` / `streaming` 的回复收尾为「已停止」。
 * 页面关闭或重新加载后，未完成的流没有控制器，只能按停止处理。
 * @param session 会话
 * @see settleReply 单条回复的收尾规则
 */
export function settleInterrupted(session: Session) {
  return session
}
