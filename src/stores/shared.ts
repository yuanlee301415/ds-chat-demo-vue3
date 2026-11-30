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

/**
 * 摘要元数据是否一致，用于判断列表顺序是否需要更新
 * @param a 会话摘要
 * @param b 会话摘要
 */
export function sameSummary(a: SessionSummary, b: SessionSummary) {
  return a.title === b.title && a.createdAt === b.createdAt && a.updatedAt === b.updatedAt
}

// 删除对象里的某个键，返回新对象
export function omitKey<T>(record: Record<string, T>, key: string): Record<string, T> {
  return Object.fromEntries(Object.entries(record).filter(([item]) => item !== key))
}
