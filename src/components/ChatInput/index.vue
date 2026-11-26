<!--
ChatInput
-->
<script setup lang="ts">
import SvgIcon from '@/components/SvgIcon/index.vue'

defineOptions({ name: 'ChatInput' })
</script>

<template>
  <div class="chat-input">
    <n-input type="textarea" :autosize="{ minRows: 1, maxRows: 8 }" :bordered="false" />

    <n-flex class="function-row" :wrap="false" justify="space-between" align="center" :size="8">
      <n-flex class="toggles" :wrap="false" align="center" :size="10">
        <n-tag size="small" round checkable>深度思考</n-tag>
        <n-tag size="small" round checkable>智能搜索</n-tag>
      </n-flex>

      <n-flex class="right" :wrap="false" :size="4" align="center">
        <n-button quaternary size="small" round>
          <template #icon>
            <n-icon :size="20">
              <SvgIcon icon="i-mdi:microphone-outline" />
            </n-icon>
          </template>
        </n-button>
        <n-button quaternary size="small" round>
          <template #icon>
            <n-icon :size="20">
              <SvgIcon icon="i-mdi:attach-file" />
            </n-icon>
          </template>
        </n-button>
        <n-button quaternary size="small" round>
          <template #icon>
            <n-icon :size="20">
              <SvgIcon icon="i-mdi:navigation-variant-outline" />
            </n-icon>
          </template>
        </n-button>
      </n-flex>
    </n-flex>
  </div>
</template>

<style scoped lang="less">
.chat-input {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: min(760px, 100%);
  padding: 6px;
  background: rgb(128 128 128 / 6%);
  border: 1px solid rgb(128 128 128 / 24%);
  border-radius: 16px;
  transition: border-color 0.15s;

  &:focus-within {
    border-color: rgb(128 128 128 / 74%);
  }

  .function-row {
    .toggles {
      min-width: 0;
    }

    .right {
      flex-shrink: 0;
      margin-left: auto;

      button {
        width: 34px;
      }
    }
  }
}
</style>
