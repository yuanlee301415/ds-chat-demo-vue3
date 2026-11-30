/*
 * 会话 store
 * */

import type { SessionSummary, Session } from '@/servers/chat/typings.ts'
import { defineStore } from 'pinia'
import { StoreId } from '@/enum'
import { settleInterrupted } from '@/servers/chat/interrupted.ts'
import { useRuntimeStore } from './runtime.ts'
import { sortSessions, sameSummary, omitKey } from '../shared.ts'

// 缓存对话的数量上限
const SESSION_CACHE_LIMIT = 5

export const useSessionStore = defineStore(StoreId.Chat, () => {
  const { runtime } = useRuntimeStore()
  const db = runtime.db

  // 会话列表
  const sessions = shallowRef<SessionSummary[]>([])
  const sessionCache = shallowRef<Record<Session['id'], Session>>({})
  const sessionLoadErrors = shallowRef<Record<SessionSummary['id'], boolean>>({})

  const ready = ref(false)
  const initError = ref(false)
  const replacing = ref(false)
  const activeId = ref<SessionSummary['id'] | null>(null)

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

  /**
   * 记录会话访问顺序，供 LRU 淘汰使用
   * @param id 会话 Id
   */
  function touch(id: SessionSummary['id']) {
    runtime.accessSequence += 1
    runtime.sessionAccess.set(id, runtime.accessSequence)
  }

  /**
   * 加载会话
   * - 同一会话合并并发读取；已缓存的直接返回
   * @param id 会话 Id
   */
  function ensureLoaded(id: SessionSummary['id']): Promise<void> {
    if (sessionCache.value[id] !== undefined) return Promise.resolve()

    const pending = runtime.sessionLoads.get(id)
    if (pending !== undefined) return Promise.resolve()

    sessionLoadErrors.value = { ...sessionLoadErrors.value, [id]: false }

    const epoch = runtime.historyEpoch
    const load: { promise: Promise<void> } = { promise: Promise.resolve() }

    runtime.sessionLoads.set(id, load)

    load.promise = (async () => {
      try {
        const stored = await db.loadSession(id)

        // 整表替换已发生：这次读取属于旧历史，不能写回新缓存
        if (epoch !== runtime.historyEpoch || runtime.sessionLoads.get(id) !== load) return

        const summary = sessions.value.find((_) => _.id === id)
        if (!summary) return

        if (stored === undefined) {
          throw new Error(`Session ${id} is missing from local storage`)
        }

        // 读取期间可能已在列表重命名，保留最新元数据，不能让旧读取覆盖它
        const loaded = sameSummary(stored, summary) ? stored : { ...stored, ...summary }
        // 上次关闭页面时未完成的回复，重新加载时按「已停止」收尾并落盘
        const session = settleInterrupted(loaded)
        // console.log('ensureLoaded>loaded:', { loaded, session: session, '===': session === loaded })
        touch(id)
        sessionCache.value = { ...sessionCache.value, [id]: session }
        if (session !== loaded) {
          persist(id)
        }
        trimSessionCache()
      } catch (e) {
        console.error('ensureLoaded::\n', e)
        if (epoch === runtime.historyEpoch && runtime.sessionLoads.get(id) === load) {
          sessionLoadErrors.value = { ...sessionLoadErrors.value, [id]: true }
        }
      } finally {
        if (runtime.sessionLoads.get(id) === load) {
          runtime.sessionLoads.delete(id)
        }
      }
    })()

    return load.promise
  }

  /**
   * 落盘
   * - 成功后才清掉未保存标记
   * - 失败保留标记并记录，界面可提示重试
   */
  function persist(id: SessionSummary['id']) {
    const session = sessionCache.value[id]
    if (session === undefined) return

    runtime.unsavedSessions.add(id)
    if (runtime.deletingSessions.has(id)) return

    const epoch = runtime.historyEpoch
    const files = runtime.pendingFiles.get(id)

    void db
      .saveSession(session, files)
      .then(() => {
        console.log('persist>session:', session)
        // 整表替换已发生：这次写入属于旧历史，不能影响新列表。
        if (epoch !== runtime.historyEpoch || sessionCache.value[id] !== session) {
          return
        }

        if (runtime.pendingFiles.get(id) === files) {
          runtime.pendingFiles.delete(id)
        }

        runtime.unsavedSessions.delete(id)
        sessionLoadErrors.value = omitKey(sessionLoadErrors.value, id)
        trimSessionCache()
      })
      .catch((err: unknown) => {
        console.error('persist::\n', err)
        if (epoch !== runtime.historyEpoch) return
        if (sessionCache.value[id] !== undefined) {
          sessionLoadErrors.value = { ...sessionLoadErrors.value, [id]: true }
        }
      })
  }

  /**
   * 淘汰会话缓存
   * - 超过缓存上限时淘汰最久未访问且可淘汰的会话
   * - 当前会话、生成中及尚未成功保存的会话不淘汰
   */
  function trimSessionCache() {
    const ids = Object.keys(sessionCache.value)
    if (ids.length <= SESSION_CACHE_LIMIT) return

    const removable = ids
      .filter((id) => activeId.value !== id && !runtime.streaming.has(id) && !runtime.unsavedSessions.has(id) && !runtime.deletingSessions.has(id))
      .sort((a, b) => (runtime.sessionAccess.get(a) ?? 0) - (runtime.sessionAccess.get(b) ?? 0))

    const evicted = new Set(removable.slice(0, ids.length - SESSION_CACHE_LIMIT))

    if (evicted.size === 0) return

    for (const id of evicted) {
      runtime.sessionAccess.delete(id)
    }

    sessionCache.value = Object.fromEntries(Object.entries(sessionCache.value).filter(([id]) => !evicted.has(id)))
  }

  /**
   * 选择会话
   * - null 回到欢迎页
   * - 只改 `activeId`，旧的在途读取不会把界面切回去
   * @param id 会话 Id
   */
  function select(id: SessionSummary['id']) {
    if (replacing.value) return
    if (!sessions.value.some((_) => _.id === id)) return

    if (id === null) {
      activeId.value = null
    } else {
      touch(id)
      activeId.value = id
      void ensureLoaded(id)
    }

    trimSessionCache()
  }

  // 新对话
  function newChat() {
    if (replacing.value) return
    activeId.value = null
    trimSessionCache()
  }

  return {
    sessions,
    activeId,
    sessionCache,

    init,
    select,
    newChat,
  }
})
