<script setup lang="ts">
import Content from './modules/Content/index.vue'
import Footer from './modules/Footer/index.vue'

defineOptions({ name: 'LayoutIndex' })
</script>

<template>
  <n-layout class="layout-container size-full" content-class="flex flex-col overflow-hidden">
    <div class="layout-main-container flex-1 flex overflow-hidden">
      <div class="layout-right flex-1 flex flex-col overflow-hidden">
        <Content />
        <Footer />
      </div>
    </div>
  </n-layout>
</template>
