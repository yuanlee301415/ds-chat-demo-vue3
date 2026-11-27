<!--
会话列表
-->
<script setup lang="ts">
defineOptions({ name: 'SessionList' })
</script>

<template>
  <div class="session-list">
    <dl class="group">
      <dt>今天</dt>
      <dd>
        <n-button quaternary>Test acknowledged</n-button>
        <n-button quaternary>Hello greeting</n-button>
      </dd>
    </dl>

    <dl class="group">
      <dt>昨天</dt>
      <dd>
        <n-button quaternary>Test acknowledged</n-button>
        <n-button quaternary>Hello greeting</n-button>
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
