/*
 * 会话 store
 * */

import { type SessionSummary } from '@/servers/chat/typings.ts'
import { defineStore } from 'pinia'
import { StoreId } from '@/enum'
import { useRuntimeStore } from '@/stores/modules/runtime.ts'
import { sortSessions } from '../shared.ts'

export const useSessionStore = defineStore(StoreId.Chat, () => {
  const { runtime } = useRuntimeStore()
  const db = runtime.db

  // 会话列表
  const sessions = shallowRef<SessionSummary[]>([])
  const ready = ref(false)
  const initError = ref(false)

  // 初始化会话列表；并发调用共享同一次加载
  function init(): Promise<void> {
    if (ready.value) return Promise.resolve()

    if (runtime.initTask !== undefined) return runtime.initTask

    const epoch = runtime.historyEpoch

    runtime.initTask = (async () => {
      try {
        const summaries = await db.loadSessionSummaries()
        if (epoch == runtime.historyEpoch) {
          sessions.value = sortSessions(summaries)
          console.log('sessions:', sessions.value)
          initError.value = false
          ready.value = true
        }
      } catch (err) {
        if (epoch === runtime.historyEpoch) {
          initError.value = true
          console.error('useSessionStore>init:', err)
        }
      } finally {
        if (epoch === runtime.historyEpoch) {
          runtime.initTask = undefined
        }
      }
    })()

    return runtime.initTask
  }

  return {
    sessions,

    init,
  }
})
