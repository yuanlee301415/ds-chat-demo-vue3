/*
 * 本地库
 * */
import { openDB, type DBSchema, type IDBPDatabase, type IDBPTransaction, type StoreNames } from 'idb'
import { type SessionSummary, type Session, toSessionSummary } from '@/servers/chat/typings.ts'
import { APP_NAMESPACE } from '@/servers/appNamespace.ts'

/**
 * 本地库结构版本：v2 增加导入暂存 `sessionsStaging` / `filesStaging`。
 * 升级只补建缺失的 store，不迁移旧数据；库名由 `APP_NAMESPACE` 派生。
 *
 * @see APP_NAMESPACE 命名空间的唯一来源
 * @see CHANGELOGS.md（P2-01 库结构、P6-05 暂存替换）
 */
const DB_NAME = APP_NAMESPACE
const DB_VERSION = 2

// 文件引用留在摘要中，删除会话时通过索引判断原件是否仍被引用
type StoredSessionSummary = SessionSummary & {
  // 该会话引用的附件 id，用于删除时判断原件是否仍被引用
  fileIds: string[]
}

/**
 * 本地库结构
 * - 会话详情
 * - 会话摘要
 * - 附件原件
 * - 导入时使用的两张暂存表
 * @see Session / SessionSummary
 * @see StoredFile 原件模型
 */
interface ChatDB extends DBSchema {
  // 会话详情
  sessions: { key: string; value: Session }

  // 会话摘要（列表用）
  sessionSummaries: {
    // 摘要主键，等于会话 id
    key: string
    // 摘要内容
    value: StoredSessionSummary
    // 附件引用索引（multiEntry
    indexes: { fileIds: string }
  }

  // 附件原件
  files: { key: string; value: StoredFile }

  /**
   * 导入暂存
   * - 导入过程中会话与原件只写这两张表，`sessions` / `files` 保持不变；
   * - 全部校验通过后在同一事务里换表并清空暂存，失败时只清暂存。
   */
  sessionsStaging: { key: string; value: Session }

  // 导入暂存的附件原件
  filesStaging: { key: string; value: StoredFile }
}

/**
 * 文件原件按附件的本地 id 存储，所有引用同一 id 的消息共用一份；用于缩略图、打开查看，以及没有 serverId 时补传
 * @see FileAttachment.id 附件 id 的定义
 */
export type StoredFile = {
  // 附件本地 id（对应 `FileAttachment.id`
  id: string
  // 原件二进制
  blob: Blob
}

/** 本地库的操作面
 * - 每个 Pinia 实例一份，连接缓存在闭包里，不写模块级可变全局
 */
export interface ChatDBHandle {
  // 读取全部会话摘要（未排序）
  loadSessionSummaries(): Promise<SessionSummary[]>

  // 按 id 读取会话详情
  loadSession(id: SessionSummary['id']): Promise<Session | undefined>
}

/**
 * 创建本地库句柄
 * - 连接 Promise 缓存在闭包里，打开失败时清空以便重试
 * - 每个操作拿到连接后立即开事务
 * - IndexedDB 按创建顺序执行范围重叠的事务，读取总能看到之前的写入
 */
export function createChatDB(): ChatDBHandle {
  let promise: Promise<IDBPDatabase<ChatDB>> | null = null

  function getDB(): Promise<IDBPDatabase<ChatDB>> {
    ;(promise ??= openDB(DB_NAME, DB_VERSION, {
      upgrade(db: IDBPDatabase<ChatDB>, _oldVersion: number, _newVersion: number | null, tx: IDBPTransaction<ChatDB, StoreNames<ChatDB>[], 'versionchange'>) {
        for (const name of ['sessions', 'files', 'sessionsStaging', 'filesStaging'] as const) {
          if (!db.objectStoreNames.contains(name)) {
            db.createObjectStore(name, { keyPath: 'id' })
          }
        }
        const summaries = db.objectStoreNames.contains('sessionSummaries') ? tx.objectStore('sessionSummaries') : db.createObjectStore('sessionSummaries', { keyPath: 'id' })

        if (!summaries.indexNames.contains('fileIds')) {
          summaries.createIndex('fileIds', 'fileIds', { multiEntry: true })
        }
      },
    })).catch((err: unknown) => {
      // 打开失败后允许界面重试，避免一直复用已拒绝的 Promise。
      promise = null
      throw err
    })
    return promise
  }

  // 读取全部会话摘要（未排序）
  async function loadSessionSummaries() {
    return (await (await getDB()).getAll('sessionSummaries')).map(toSessionSummary)
  }

  /**
   * 读取会话详情
   * @param id 会话 id
   */
  async function loadSession(id: SessionSummary['id']) {
    return (await getDB()).get('sessions', id)
  }

  return {
    loadSessionSummaries,

    loadSession,
  }
}
