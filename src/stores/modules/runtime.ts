/*
 * 运行态 store
 * */

import { defineStore } from 'pinia'
import { type StoredFile, type ChatDBHandle, createChatDB } from '@/servers/chat/db.ts'

// 一次流式生成的句柄：中止用 controller，收尾（含落盘）用 done
export interface StreamHandle {
  // 中止本次生成
  controller: AbortController
  // 流结束且状态落盘后 resolve
  done: Promise<void>
}

/**
 * 非响应式的运行态
 * - 每个 Pinia 实例创建一份，由 session/stream store 共享
 */
export interface ChatRuntime {
  // 会话最近访问时间（毫秒），用于缓存淘汰
  sessionAccess: Map<string, number>
  // 访问序号，越大越新；与 sessionAccess 一起实现 LRU
  accessSequence: number
  // 有未落盘改动的会话 id
  unsavedSessions: Set<string>
  // 尚未写入 DB 的附件原件
  pendingFiles: Map<string, StoredFile[]>
  // 正在删除的会话，避免并发操作
  deletingSessions: Set<string>
  // 每个会话的流句柄
  streaming: Map<string, StreamHandle>
  // 进行中的删除任务；整表替换前等它们把内存同步完
  deletionTasks: Set<Promise<boolean>>
  // 历史替换纪元：每次整表替换递增，使在途读取 / 落盘的完成回调失效
  historyEpoch: number
  // 每个会话注册的流式 flush 回调
  streamFlushes: Map<string, () => void>
  // 进行中的自动标题请求，切换/删除会话时中止
  titleRequests: Set<AbortController>
  // 会话详情的并发加载去重
  sessionLoads: Map<string, { promise: Promise<void> }>
  // 本地库句柄；连接缓存在句柄闭包里，不写模块级可变全局
  db: ChatDBHandle
  // 初始化任务，只跑一次
  initTask?: Promise<void>
}

// 创建一份空运行态
export function createChatRuntime(): ChatRuntime {
  return {
    sessionAccess: new Map(),
    accessSequence: 0,
    unsavedSessions: new Set(),
    pendingFiles: new Map(),
    deletingSessions: new Set(),
    streaming: new Map(),
    deletionTasks: new Set(),
    historyEpoch: 0,
    streamFlushes: new Map(),
    titleRequests: new Set(),
    sessionLoads: new Map(),
    db: createChatDB(),
    initTask: undefined,
  }
}

export const useRuntimeStore = defineStore('chatRuntime', () => {
  const runtime: ChatRuntime = markRaw(createChatRuntime())
  return {
    runtime,
  }
})
