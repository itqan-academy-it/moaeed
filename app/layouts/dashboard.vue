<script setup lang="ts">
import ScheduleHeader from '~/features/schedule/components/ScheduleHeader.vue'
import { accessRedirect } from '~/features/auth/access'

const route = useRoute()
const access = useAccess()
const { authError, writeError, loadError } = useWorkspace().state
const allowed = computed(() => access.value !== 'pending' && !accessRedirect(route.path, access.value))
</script>

<template>
  <div>
    <ScheduleHeader />
    <main class="workspace route-panel">
      <nav class="dashboard-links" aria-label="صفحات الإدارة">
        <NuxtLink to="/">الجدول</NuxtLink>
        <NuxtLink to="/dashboard">الرئيسية</NuxtLink>
        <NuxtLink to="/dashboard/rooms">الغرف</NuxtLink>
        <NuxtLink v-if="access === 'editor'" to="/dashboard/teachers">المعلّمون</NuxtLink>
        <NuxtLink v-if="access === 'editor'" to="/dashboard/settings">الإعدادات</NuxtLink>
      </nav>
      <p v-if="authError || writeError || loadError" class="form-error" role="alert">
        {{ authError || writeError || loadError }}
      </p>
      <slot v-if="allowed" />
      <p v-else role="status">جارٍ التحميل…</p>
    </main>
  </div>
</template>
