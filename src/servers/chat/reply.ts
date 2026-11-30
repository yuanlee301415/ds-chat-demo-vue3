import { type AssistantMessage, type ReplyStatus, type ReplyBlock, REPLY_BLOCK_TYPE } from './typings.ts'
import { STOP_REASON } from '../api/typings.ts'

/**
 * 回复结束：未结束的思考块以当前时间收尾。
 * 安全拒绝（stop_reason: refusal）时已下发的思考与正文不能撤回，按协议要求由客户端丢弃，只保留工具块。
 */
export function settleReply(reply: AssistantMessage, status: Extract<ReplyStatus, 'done' | 'stopped' | 'error'>, now: number, error?: AssistantMessage['error']): AssistantMessage {
  return {
    ...reply,
    status,
    error,
    blocks: reply.blocks.flatMap((block): ReplyBlock[] => {
      if (reply.stopReason === STOP_REASON.Refusal && (block.type === REPLY_BLOCK_TYPE.Thinking || block.type === REPLY_BLOCK_TYPE.Text)) return []
      return block.type === REPLY_BLOCK_TYPE.Thinking && block.startedAt !== undefined && block.endedAt === undefined ? [{ ...block, endedAt: now }] : [block]
    }),
  }
}
