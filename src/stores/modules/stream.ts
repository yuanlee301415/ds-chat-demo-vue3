import { defineStore } from 'pinia'
import { StoreId } from '@/enum'
import type { Session } from '@/servers/chat/typings.ts'

export const useStreamStore = defineStore(StoreId.Stream, () => {
  // 正在生成的会话 id
  const streamingIds = shallowRef<Record<string, true>>({})

  // 当前会话是否正在生成
  function isStreaming(id: Session['id']): boolean {
    return streamingIds.value[id] === true
  }

  return {
    isStreaming,
  }
})
