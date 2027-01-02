<script setup lang="ts">
import type { DialogName } from '../composables/useDialogs.ts'
import { provideWorkspace } from '../composables/useWorkspace.ts'
import CopyWeekDialog from '../features/schedule/components/CopyWeekDialog.vue'
import ImportDialog from '../features/schedule/components/ImportDialog.vue'
import SessionDialog from '../features/sessions/components/SessionDialog.vue'
import ClearSessionsDialog from '../features/sessions/components/ClearSessionsDialog.vue'
import ShareDayDialog from '../features/sharing/components/ShareDayDialog.vue'
import { Menu, X } from 'lucide-vue-next'
import AppSidebar from './AppSidebar.vue'
import AppNavbar from './AppNavbar.vue'
import PwaNotice from '~/features/pwa/components/PwaNotice.vue'
import { useWorkspaceNavigation } from '../composables/useWorkspaceNavigation'

const route = useRoute()
const workspace = provideWorkspace(() => route.meta.layout === 'dashboard')
useWorkspaceNavigation(workspace)

const access = useAccess()
const linkedTeacher = useTeacherAccess()
const showSidebar = computed(() => linkedTeacher.value || access.value === 'editor' || access.value === 'local')
const desktop = window.matchMedia('(min-width: 1200px)')
const pinned = ref(desktop.matches)
const drawerOpen = ref(false)
function syncSidebar() {
  pinned.value = desktop.matches
  drawerOpen.value = false
}
onMounted(() => desktop.addEventListener('change', syncSidebar))
onUnmounted(() => desktop.removeEventListener('change', syncSidebar))
watch([showSidebar, () => route.path], () => { drawerOpen.value = false })

const { modal } = workspace.dialogs
const sessionViews: DialogName[] = ['details', 'form', 'repeat', 'complete', 'notes', 'reset-progress', 'delete']
</script>

<template>
  <div class="app-shell">
    <PwaNotice />
    <AppNavbar>
      <USlideover v-if="showSidebar && !pinned" v-model:open="drawerOpen" side="right" title="القائمة الرئيسية"
        :ui="{ content: 'sidebar-drawer', overlay: 'sidebar-overlay', header: 'sidebar-heading' }">
        <button type="button" class="navbar-action" aria-label="فتح القائمة الرئيسية">
          <Menu :size="21" aria-hidden="true" />
        </button>
        <template #close>
          <button type="button" class="icon-button" aria-label="إغلاق القائمة"><X :size="18" /></button>
        </template>
        <template #body>
          <AppSidebar @select="drawerOpen = false" />
        </template>
      </USlideover>
    </AppNavbar>
    <div class="app-body">
      <aside v-if="showSidebar && pinned" class="sidebar-panel">
        <AppSidebar />
      </aside>
      <div class="page-layout">
        <NuxtLayout>
          <NuxtPage />
        </NuxtLayout>
      </div>
    </div>
  </div>

  <SessionDialog v-if="modal && sessionViews.includes(modal)" />
  <ClearSessionsDialog v-else-if="modal === 'delete-day' || modal === 'examples'" />
  <CopyWeekDialog v-else-if="modal === 'copy-week'" />
  <ImportDialog v-else-if="modal === 'import'" />
  <ShareDayDialog v-else-if="modal === 'share-day'" />
</template>

<style>
.app-body { flex: 1 0 auto; display: flex; }
.app-body > .page-layout { flex: 1 1 0; min-width: 0; }
.sidebar-panel {
  flex: 0 0 clamp(12rem, 15vw, 15rem);
  padding: clamp(20px, 3vw, 38px) 14px;
  background: white;
  border-inline-end: 1px solid var(--line);
}
.sidebar-panel nav { position: sticky; top: 20px; }
.sidebar-overlay { z-index: 50; background: #102d2580; }
.sidebar-drawer { z-index: 51; max-width: min(19rem, 88vw); background: white; color: var(--forest); }
.sidebar-heading { justify-content: space-between; }
.sidebar-heading .icon-button { width: 44px; height: 44px; }
</style>
