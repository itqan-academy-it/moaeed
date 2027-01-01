<script setup lang="ts">
import { ar } from '@nuxt/ui/locale'
import ScheduleApp from '../src/App.vue'
</script>

<template>
  <UApp :locale="ar">
    <ScheduleApp />
  </UApp>
</template>
