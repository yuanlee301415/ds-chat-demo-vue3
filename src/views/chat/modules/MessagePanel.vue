<!--
消息
-->
<script setup lang="ts">
import MessageList from '@/components/MessageList/index.vue'
import ChatInput from '@/components/ChatInput/index.vue'
</script>

<template>
  <div class="message-panel view">
    <header class="message-header header">
      <n-h6>Test 2 acknowledged</n-h6>
    </header>

    <div class="message-main container">
      <MessageList />
    </div>

    <div class="message-footer">
      <ChatInput />
    </div>
  </div>
</template>

<style scoped lang="less">
.message-panel {
  display: flex;
  flex-direction: column;
  overflow: hidden;

  .message-header {
    flex-shrink: 0;
    height: 60px;
    padding: 12px 18px 0;
    display: flex;
    align-items: center;
  }

  .message-main {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 0;
    overflow-y: auto;
  }

  .message-footer {
    width: calc(var(--message-list-max-width) - 64px);
    max-width: calc(100% - 32px);
    margin: auto auto 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    position: sticky;
    z-index: 10;
    bottom: 0;
  }
}
</style>
