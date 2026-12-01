<!--
消息列表
-->

<script setup lang="ts">
import { type Message, MESSAGE_ROLE, REPLY_STATUS, type Session } from '@/servers/chat/typings.ts'
import UserMessage from './UserMessage.vue'
import AssistantMessage from './AssistantMessage.vue'
import { buildMessageVersions, getVisibleMessages, type MessageVersions } from '@/servers/chat/branches.ts'

defineOptions({ name: 'MessageList' })

const props = defineProps<{
  // 会话
  session: Session

  // 生成中
  streaming: boolean
}>()

/**
 * 可见消息 + 版本信息；
 * 同一父节点下超过一个版本才显示切换器
 */
const items = computed(() => {
  const versions = buildMessageVersions(props.session, new Map())
  return getVisibleMessages(props.session).map((message) => {
    const info = versions.get(message.id)
    const multiple: MessageVersions | undefined = info !== undefined && info.ids.length ? info : undefined
    return { message, versions: multiple }
  })
})

/**
 * 是否生成中
 * @param msg 消息
 */
function isStreaming(msg: Message) {
  return props.streaming && msg.role === MESSAGE_ROLE.Assistant && (msg.status === REPLY_STATUS.Pending || msg.status === REPLY_STATUS.Streaming)
}
</script>

<template>
  <div class="message-list">
    <div class="message-inner">
      <div v-for="item of items" :key="item.message.id" class="message-list-item">
        <UserMessage v-if="item.message.role === MESSAGE_ROLE.User" :session-id="session.id" :message="item.message" />
        <AssistantMessage v-else-if="item.message.role === MESSAGE_ROLE.Assistant" :session-id="session.id" :message="item.message" :streaming="isStreaming(item.message)" />
        <!--Todo: 版本切换-->
      </div>
    </div>
  </div>
</template>

<style scoped lang="less">
.message-list {
  height: 100%;
  overflow-y: auto;

  .message-inner {
    display: flex;
    flex-flow: column;
    gap: 16px;
    width: min(860px, 100% - 48px);
    margin: auto;
    padding: 24px 0 30px;
  }
}
</style>
