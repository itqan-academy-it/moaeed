<script setup lang="ts">
import { BookOpen, CalendarDays, DoorOpen, Settings, UsersRound } from 'lucide-vue-next'
import { dashboardRoutes } from '#shared/utils/appRoutes.js'

defineEmits<{ select: [] }>()
const access = useAccess()
const linkedTeacher = useTeacherAccess()
const icons = new Map([
  ['/dashboard/rooms', DoorOpen],
  ['/dashboard/teachers', UsersRound],
  ['/dashboard/settings', Settings],
])
const links = computed(() => [
  { to: '/', label: 'الجدول', icon: CalendarDays },
  ...(linkedTeacher.value ? [{ to: '/my-sessions', label: 'حلقاتي', icon: BookOpen }] : []),
  ...dashboardRoutes
    .filter(page => access.value === 'editor' || (access.value === 'local' && page.local))
    .map(page => ({ ...page, icon: icons.get(page.to) })),
])
</script>

<template>
  <nav class="sidebar-links" aria-label="التنقل الرئيسي">
    <NuxtLink v-for="link in links" :key="link.to" :to="link.to" @click="$emit('select')">
      <component :is="link.icon" :size="19" aria-hidden="true" />
      {{ link.label }}
    </NuxtLink>
  </nav>
</template>

<style scoped>
.sidebar-links { display: grid; gap: 6px; }
.sidebar-links a {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 16px;
  min-height: 48px;
  border-radius: 11px;
  color: var(--forest);
  text-decoration: none;
  font-weight: 600;
}
.sidebar-links a:hover { background: var(--accent-soft); }
.sidebar-links a[aria-current="page"] { background: var(--forest); color: var(--on-forest); }
.sidebar-links a[aria-current="page"] svg { color: var(--gold); }
</style>
