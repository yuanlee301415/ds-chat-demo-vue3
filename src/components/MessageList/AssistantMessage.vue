<!--
助手消息
-->
<script setup lang="ts">
import type { AssistantMessage, Session } from '@/servers/chat/typings.ts'
import { useReplyView } from '@/components/MessageList/useReplyView.ts'

const props = defineProps<{
  sessionId: Session['id']
  message: AssistantMessage
  streaming: boolean
}>()

const view = useReplyView(
  () => props.message,
  () => props.streaming,
)
</script>

<template>
  <div class="message-assistant">
    <div class="markdown-content">
      <pre>{{ view.answer?.text }}</pre>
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
