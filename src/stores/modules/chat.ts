/*
 * Chat store
 * */

import { defineStore } from 'pinia'
import { StoreId } from '@/enum'
import { type SessionSummary } from '@/servers/chat/typings.ts'

export const useChatStore = defineStore(StoreId.Chat, () => {
  const sessions = shallowRef<SessionSummary[]>([])

  return {
    sessions,
  }
})
