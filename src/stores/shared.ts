/*
 * Store 工具函数
 * */

import type { SessionSummary } from '@/servers/chat/typings.ts'

/**
 * 按更新时间降序排序
 * @param sessions 会话列表
 */
export function sortSessions(sessions: SessionSummary[]): SessionSummary[] {
  return [...sessions].sort((a, b) => b.updatedAt - a.updatedAt)
}
