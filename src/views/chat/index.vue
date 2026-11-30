<!--
对话页面
-->
<script setup lang="ts">
import { useSessionStore } from '@/stores/modules/session.ts'
import SideBar from '@/components/SideBar.vue'
import WelcomePanel from './modules/WelcomePanel.vue'
import SessionPanel from './modules/SessionPanel.vue'

defineOptions({ name: 'ChatView' })

const sessionStore = useSessionStore()

const activeSession = computed(() => (sessionStore.activeId ? sessionStore.sessionCache[sessionStore.activeId] : null))

sessionStore.init()
</script>

<template>
  <n-layout class="chat-view shell" has-sider>
    <!--Side -->
    <n-layout-sider :width="240" :collapsed-width="64" collapse-mode="width" :show-trigger="false" bordered>
      <SideBar />
    </n-layout-sider>
    <!--Side End-->

    <!--Content-->
    <n-layout-content class="content">
      <div class="save-error"></div>

      <div class="workspace">
        <div class="stage">
          <SessionPanel v-if="activeSession" :session="activeSession" />
          <WelcomePanel v-else />
        </div>

        <!--<SearchPanel />-->
      </div>
    </n-layout-content>
    <!--Content End-->
  </n-layout>
</template>

<style scoped lang="less">
.chat-view {
  height: 100%;

  .content {
    display: flex;
    flex-direction: column;

    .workspace {
      height: 100%;
      overflow: hidden;
      display: flex;
      min-height: 0;

      .stage {
        display: flex;
        flex: 1;
        flex-direction: column;
        min-width: 0;
      }
    }
  }
}
</style>
