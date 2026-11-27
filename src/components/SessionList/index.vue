<!--
会话列表
-->
<script setup lang="ts">
import { useSessionStore } from '@/stores/modules/session.ts'
import { groupSessions } from '@/servers/chat/sessionGroups.ts'

defineOptions({ name: 'SessionList' })

const props = defineProps<{
  // 当前时间戳
  now: number
}>()

const sessionStore = useSessionStore()

// 按更新时间分组
const groups = computed(() => groupSessions(sessionStore.sessions, props.now))
</script>

<template>
  <div class="session-list">
    <dl v-for="group of groups" :key="group.key" class="group">
      <dt>{{ group.label }}</dt>
      <dd>
        <n-button v-for="session of group.sessions" :key="session.id" quaternary>{{ session.title }}</n-button>
      </dd>
    </dl>
  </div>
</template>

<style scoped lang="less">
.session-list {
  .group {
    padding: 5px 0;

    dt {
      color: var(--alias-label-tertiary);
      padding: 12px 10px;
      font-weight: 500;
      line-height: 18px;
    }

    dd {
      display: flex;
      flex-direction: column;
      gap: 5px;

      :deep(.n-button) {
        justify-content: start;
        height: 40px;
        border-radius: 12px;
      }
    }
  }
}
</style>
