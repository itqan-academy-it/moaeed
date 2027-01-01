<script setup lang="ts">
import { ar } from '@nuxt/ui/locale'
import ScheduleWorkspace from './components/ScheduleWorkspace.vue'
</script>

<template>
  <UApp :locale="ar">
    <ScheduleWorkspace />
  </UApp>
</template>
