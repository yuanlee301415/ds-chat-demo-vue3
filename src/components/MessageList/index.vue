<!--
消息列表
-->

<script setup lang="ts">
import type { Session } from '@/servers/chat/typings.ts'

defineOptions({ name: 'MessageList' })
defineProps<{
  // 会话
  session: Session
}>()
</script>

<template>
  <div class="message-list">
    <n-scrollbar>
      <details open>
        <summary>MessageList</summary>
        <pre>{{ session }}</pre>
      </details>
    </n-scrollbar>
  </div>
</template>

<style scoped lang="less">
.message-list {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}
</style>
