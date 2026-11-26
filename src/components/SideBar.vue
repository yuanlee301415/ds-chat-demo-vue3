<!--
Sidebar
-->
<script setup lang="ts">
import SvgIcon from '@/components/SvgIcon/index.vue'
import SessionList from '@/components/SessionList/index.vue'
import { groupSessions } from '@/servers/chat/sessionGroups.ts'
import { useChatStore } from '@/stores/modules/chat.ts'

const chatStore = useChatStore()

/** 分组基准时间；跨午夜或窗口重新聚焦时刷新。 */
const now = ref(Date.now())

/** 按更新时间分组；入参已由 session store 排序。 */
const groups = computed(() => groupSessions(chatStore.sessions, now.value))

function handleNewChat() {}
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

    <n-button size="medium" round secondary class="new-chat" @click="handleNewChat">
      <template #icon>
        <n-icon>
          <SvgIcon icon="i-tabler:message-circle-plus" />
        </n-icon>
      </template>
      开启新对话
    </n-button>

    <div class="list-wrap">
      <pre>{{ groups }}</pre>
      <SessionList />
    </div>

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
