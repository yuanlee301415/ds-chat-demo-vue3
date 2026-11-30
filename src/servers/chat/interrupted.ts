import { type Session, MESSAGE_ROLE, REPLY_STATUS } from './typings.ts'
import { settleReply } from './reply.ts'

/**
 * 把仍处于 `pending` / `streaming` 的回复收尾为「已停止」。
 * 页面关闭或重新加载后，未完成的流没有控制器，只能按停止处理。
 * @param session 会话
 */
export function settleInterrupted(session: Session): Session {
  const interrupted = session.messages.some((msg) => msg.role === MESSAGE_ROLE.Assistant && (msg.status === REPLY_STATUS.Pending || msg.status === REPLY_STATUS.Streaming))
  if (!interrupted) {
    console.log('settleInterrupted>已结束>session:', session)
    return session
  }
  console.log('settleInterrupted>未结束>session:', session)
  return {
    ...session,
    messages: session.messages.map((msg) =>
      msg.role === MESSAGE_ROLE.Assistant && (msg.status === REPLY_STATUS.Pending || msg.status === REPLY_STATUS.Streaming) ? settleReply(msg, REPLY_STATUS.Stopped, session.updatedAt) : msg,
    ),
  }
}
