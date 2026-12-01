<!--
消息列表
-->

<script setup lang="ts">
import { MESSAGE_ROLE, type Session } from '@/servers/chat/typings.ts'
import UserMessage from './UserMessage.vue'
import AssistantMessage from './AssistantMessage.vue'

defineOptions({ name: 'MessageList' })
defineProps<{
  // 会话
  session: Session
}>()
</script>

<template>
  <div class="message-list">
    <div class="message-inner">
      <div v-for="msg of session.messages" :key="msg.id" class="message-list-item">
        <UserMessage v-if="msg.role === MESSAGE_ROLE.User" :session-id="session.id" :message="msg" />
        <AssistantMessage v-else-if="msg.role === MESSAGE_ROLE.Assistant" :session-id="session.id" :message="msg" />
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
