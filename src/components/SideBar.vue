<!--
侧边栏
-->
<script setup lang="ts">
import { useSessionStore } from '@/stores/modules/session.ts'
import SvgIcon from '@/components/SvgIcon/index.vue'
import SessionList from '@/components/SessionList/index.vue'

const sessionStore = useSessionStore()

// 分组基准时间；跨午夜或窗口重新聚焦时刷新
const now = ref(Date.now())
</script>

<template>
  <div class="side-bar">
    <n-flex class="top" :wrap="false" :size="8" justify="space-between" align="center">
      <n-h2 style="margin: 0">
        <n-text type="info">DS API Demo</n-text>
      </n-h2>

      <n-button size="medium" quaternary round style="width: 34px">
        <template #icon>
          <n-icon :size="20">
            <SvgIcon icon="i-tabler:layout-sidebar-right-expand" />
          </n-icon>
        </template>
      </n-button>
    </n-flex>

    <n-button size="medium" round secondary class="new-chat" @click="sessionStore.newChat()">
      <template #icon>
        <n-icon>
          <SvgIcon icon="i-tabler:message-circle-plus" />
        </n-icon>
      </template>
      开启新对话
    </n-button>

    <!--会话列表-->
    <div class="list-wrap">
      <SessionList :now="now" />
    </div>
    <!--会话列表 End-->

    <div class="bottom">
      <n-button size="large" quaternary style="width: 100%; border-radius: 10px; justify-content: start">
        <template #icon>
          <n-icon>
            <SvgIcon icon="i-tabler:settings" />
          </n-icon>
        </template>
        设置
      </n-button>
    </div>
  </div>
</template>

<style scoped lang="less">
.side-bar {
  height: 100%;
  padding: 6px 12px 10px;
  display: flex;
  flex-direction: column;

  .top {
    flex-shrink: 0;
    height: 48px;
    margin-bottom: 16px;
    padding: 15px 10px 4px;
  }

  .list-wrap {
    flex: 1;
    min-height: 0;
  }

  .bottom {
    flex-shrink: 0;
  }
}
</style>
