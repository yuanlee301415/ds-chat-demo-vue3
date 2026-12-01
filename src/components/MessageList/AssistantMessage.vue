<!--
助手消息
-->
<script setup lang="ts">
import type { AssistantMessage, Session } from '@/servers/chat/typings.ts'

defineProps<{
  sessionId: Session['id']
  message: AssistantMessage
}>()
</script>

<template>
  <div class="message-assistant">
    <div class="markdown-content">
      {{ message.blocks[0]?.text }}
    </div>

    <div class="actions">
      <n-button text size="tiny">复制</n-button>
      <n-button text size="tiny">重新生成</n-button>
    </div>
  </div>
</template>

<style scoped lang="less">
.message-assistant {
  display: flex;
  flex-flow: column;
  gap: 8px;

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
