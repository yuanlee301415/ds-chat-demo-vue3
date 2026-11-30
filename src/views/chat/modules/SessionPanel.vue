<!--
消息
-->
<script setup lang="ts">
import MessageList from '@/components/MessageList/index.vue'
import ChatInput from '@/components/ChatInput/index.vue'
import type { Session } from '@/servers/chat/typings.ts'

defineProps<{
  // 会话
  session: Session
}>()
</script>

<template>
  <div class="session-panel">
    <header class="session-header">
      <n-h6>
        <n-ellipsis>{{ session.title }}</n-ellipsis>
      </n-h6>
    </header>

    <MessageList :session="session" />

    <div class="session-footer">
      <ChatInput />
    </div>
  </div>
</template>

<style scoped lang="less">
.session-panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;

  .session-header {
    flex-shrink: 0;
    min-height: 60px;
    padding: 0 18px;
    display: flex;
    align-items: center;
    border-bottom: 1px solid rgb(128 128 128 / 18%);

    h6 {
      margin: 0;
      overflow: hidden;
    }
  }

  .message-main {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 0;
    overflow-y: auto;
  }

  .session-footer {
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    padding: 12px 24px 16px;
    border-top: 1px solid rgb(128 128 128 / 12%);
  }
}
</style>
