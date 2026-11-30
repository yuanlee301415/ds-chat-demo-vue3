<!--
会话列表
-->
<script setup lang="ts">
import type { SessionSummary } from '@/servers/chat/typings.ts'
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

/**
 * 选择会话
 * @param session 会话摘要
 */
function handleSelect(session: SessionSummary) {
  sessionStore.select(session.id)
}
</script>

<template>
  <div class="session-list">
    <dl v-for="group of groups" :key="group.key" class="group">
      <dt>{{ group.label }}</dt>
      <dd>
        <a v-for="session of group.sessions" :key="session.id" :class="{ active: sessionStore.activeId === session.id }" @click="handleSelect(session)">
          <span
            ><n-ellipsis>{{ session.title }}</n-ellipsis></span
          >
          <n-button size="small" text>
            <template #icon>
              <SvgIcon icon="i-mdi:more-horiz" />
            </template>
          </n-button>
        </a>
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

      a {
        cursor: pointer;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 5px;
        height: 40px;
        padding: 0 6px;
        border-radius: 12px;

        &.active,
        &:hover {
          background-color: var(--alias-interactive-bg-active);
        }

        &.active {
          font-weight: 600;
        }

        span {
          flex: 1;
          min-width: 0;
        }
      }
    }
  }
}
</style>
