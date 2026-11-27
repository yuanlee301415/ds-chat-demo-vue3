/*
 * Chat store
 * */

import { defineStore } from 'pinia'
import { StoreId } from '@/enum'
import { type SessionSummary } from '@/servers/chat/typings.ts'

export const useChatStore = defineStore(StoreId.Chat, () => {
  // 会话列表
  const sessions = shallowRef<SessionSummary[]>([])

  return {
    sessions,
  }
})
