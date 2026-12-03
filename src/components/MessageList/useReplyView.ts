/*
 * 助手回复 → 界面视图 映射
 * */

import type { AssistantMessage } from '@/servers/chat/typings.ts'
import { buildReplyView, ReplyView, Source } from '@/servers/chat/view.ts'

/** 来源元数据是否完全一致。 */
function sameSource(a: Source, b: Source) {
  return a.url === b.url && a.title === b.title && a.siteName === b.siteName && a.publishedAt === b.publishedAt && a.snippet === b.snippet && a.siteIcon === b.siteIcon && a.index === b.index
}

/**
 * 助手回复 → 界面视图（步骤时间线、正文、来源）。
 * 来源内容未变时复用旧数组，避免每帧文本增量都让 Markdown 重新解析引用。
 */
export function useReplyView(message: () => AssistantMessage, streaming: () => boolean) {
  const raw = computed(() => buildReplyView(message(), streaming()))
  console.log('useReplyView>raw:', raw.value)

  const sources = shallowRef<Source[]>(raw.value.sources)

  watch(raw, (next) => {
    const previous = sources.value
    if (previous.length !== next.sources.length || !previous.every((source, index) => sameSource(source, next.sources[index]!))) {
      sources.value = next.sources
      console.log('useReplyView>next:', next)
    }
  })

  return computed<ReplyView>(() => {
    const view = raw.value.sources === sources.value ? raw.value : { ...raw.value, sources: sources.value }
    console.log('useReplyView>view:', view)
    return view
  })
}
