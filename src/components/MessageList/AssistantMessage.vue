<!--
助手消息
-->
<script setup lang="ts">
import type { AssistantMessage, Session } from '@/servers/chat/typings.ts'

defineProps<{
  sessionId: Session['id']
  message: AssistantMessage
  streaming: boolean
}>()
</script>

<template>
  <div class="message-assistant">
    <div class="markdown-content">
      {{ message.blocks[0]?.text }}
    </div>

    <div class="actions">
      <n-button text size="tiny" title="复制">
        <template #icon>
          <n-icon>
            <SvgIcon icon="i-mdi:content-copy" />
          </n-icon>
        </template>
      </n-button>
      <n-button text size="tiny" title="重新生成">
        <template #icon>
          <n-icon>
            <SvgIcon icon="i-mdi:reload" />
          </n-icon>
        </template>
      </n-button>
    </div>
  </div>
</template>

<style scoped lang="less">
.message-assistant {
  display: flex;
  flex-flow: column;
  gap: 8px;

  &:hover {
    .actions {
      opacity: 1;
    }
  }

  .actions {
    display: flex;
    gap: 12px;
    opacity: 0;
  }
}
</style>
