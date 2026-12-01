<!--
用户消息
-->
<script setup lang="ts">
import type { Session, UserMessage } from '@/servers/chat/typings.ts'

defineProps<{
  sessionId: Session['id']
  message: UserMessage
}>()
</script>

<template>
  <div class="message-user">
    <div class="bubble">
      <p>{{ message.content }}</p>
    </div>
    <div class="actions">
      <n-button text size="tiny">复制</n-button>
      <n-button text size="tiny">编辑消息</n-button>
    </div>
  </div>
</template>

<style scoped lang="less">
.message-user {
  display: flex;
  flex-flow: column;
  gap: 4px;
  align-items: flex-end;

  .bubble {
    background-color: var(--alias-interactive-bg-hover);
    border-radius: 12px;
    max-width: 80%;
    padding: 10px 13px;

    p {
      white-space: nowrap;
      word-break: break-word;
    }
  }

  .actions {
    display: flex;
    gap: 12px;
    opacity: 0.7;

    &:hover {
      opacity: 1;
    }
  }
}
</style>
