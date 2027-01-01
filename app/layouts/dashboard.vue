<script setup lang="ts">
import ScheduleHeader from '~/features/schedule/components/ScheduleHeader.vue'
import { accessRedirect } from '~/features/auth/access'

const route = useRoute()
const access = useAccess()
const { authError, writeError, loadError } = useWorkspace().state
const links = computed(() => [
  { to: '/', label: 'الجدول' },
  { to: '/dashboard', label: 'الرئيسية' },
  { to: '/dashboard/rooms', label: 'الغرف' },
  ...(access.value === 'editor' ? [
    { to: '/dashboard/teachers', label: 'المعلّمون' },
    { to: '/dashboard/settings', label: 'الإعدادات' },
  ] : []),
])
const allowed = computed(() => access.value !== 'pending' && !accessRedirect(route.path, access.value))
</script>

<template>
  <div>
    <ScheduleHeader />
    <main class="workspace route-panel">
      <nav class="dashboard-links" aria-label="صفحات الإدارة">
        <UButton v-for="link in links" :key="link.to" :to="link.to" :label="link.label"
          exact variant="ghost" active-variant="soft" class="dashboard-link" />
      </nav>
      <p v-if="authError || writeError || loadError" class="form-error" role="alert">
        {{ authError || writeError || loadError }}
      </p>
      <slot v-if="allowed" />
      <p v-else role="status">جارٍ التحميل…</p>
    </main>
  </div>
</template>
