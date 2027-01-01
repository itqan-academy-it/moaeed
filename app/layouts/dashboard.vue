<script setup lang="ts">
import { dashboardRoutes } from '#shared/utils/appRoutes.js'
import ScheduleHeader from '~/features/schedule/components/ScheduleHeader.vue'
import { accessRedirect } from '~/features/auth/access'

const route = useRoute()
const access = useAccess()
const { authError, writeError, loadError } = useWorkspace().state
const allowed = computed(() => access.value !== 'pending' && !accessRedirect(route.path, access.value))
</script>

<template>
  <div>
    <ScheduleHeader management />
    <main class="workspace management-page">
      <nav v-if="allowed && access === 'editor'" class="dashboard-links" aria-label="صفحات الإدارة">
        <UButton v-for="link in dashboardRoutes" :key="link.to" :to="link.to" :label="link.label"
          exact variant="ghost" active-variant="soft" class="dashboard-link" />
      </nav>
      <div class="management-content">
        <p v-if="authError || writeError || loadError" class="form-error" role="alert">
          {{ authError || writeError || loadError }}
        </p>
        <slot v-if="allowed" />
        <p v-else role="status">جارٍ التحميل…</p>
      </div>
    </main>
  </div>
</template>

<style>
.management-page { max-width: 1200px; display: grid; gap: 16px; align-items: start; }
.management-content, .dashboard-links {
  min-width: 0;
  border: 1px solid var(--line);
  background: white;
  border-radius: 16px;
}
.management-content { padding: clamp(14px, 2.6vw, 32px); container-type: inline-size; }
.management-content h1 { margin-block-end: 18px; color: var(--forest); font-size: clamp(1.25rem, 3vw, 1.6rem); }
.management-content > .form-error { margin-block-end: 12px; }
.dashboard-links { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); padding: 5px; gap: 4px; }
.dashboard-links .dashboard-link {
  justify-content: center;
  min-height: 44px;
  padding-inline: 4px;
  color: var(--accent);
  text-decoration: none;
  font-weight: 600;
  border-radius: 10px;
}
.dashboard-link:hover { background: var(--surface-muted); }
.dashboard-links .dashboard-link[aria-current="page"] { background: var(--forest); color: white; }
@media (min-width: 960px) {
  .management-page:has(.dashboard-links) { grid-template-columns: 12rem minmax(0, 1fr); gap: 24px; }
  .dashboard-links { position: sticky; top: 16px; grid-template-columns: 1fr; padding: 8px; }
  .dashboard-links .dashboard-link { justify-content: start; padding-inline: 16px; font-size: 1rem; }
}
</style>
