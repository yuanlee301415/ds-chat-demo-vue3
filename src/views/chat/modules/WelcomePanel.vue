<!--
欢迎
-->
<script setup lang="ts">
import ChatInput from '@/components/ChatInput/index.vue'
</script>

<template>
  <div class="welcome-panel">
    <n-h2 style="margin: 0">今天有什么可以帮到你？</n-h2>
    <ChatInput />
  </div>
</template>

<style scoped lang="less">
.welcome-panel {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 20px;
  align-items: center;
  justify-content: center;
  padding: 32px 24px;
}
</style>
