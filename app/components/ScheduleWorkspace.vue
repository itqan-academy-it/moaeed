<script setup lang="ts">
import type { DialogName } from '../composables/useDialogs.ts'
import { provideWorkspace } from '../composables/useWorkspace.ts'
import CopyWeekDialog from '../features/schedule/components/CopyWeekDialog.vue'
import ImportDialog from '../features/schedule/components/ImportDialog.vue'
import SessionDialog from '../features/sessions/components/SessionDialog.vue'
import ClearSessionsDialog from '../features/sessions/components/ClearSessionsDialog.vue'
import ShareDayDialog from '../features/sharing/components/ShareDayDialog.vue'
import PwaNotice from '~/features/pwa/components/PwaNotice.vue'
import { useWorkspaceNavigation } from '../composables/useWorkspaceNavigation'

const route = useRoute()
const workspace = provideWorkspace(() => route.path.toLowerCase().startsWith('/dashboard/'))
useWorkspaceNavigation(workspace)

const { modal } = workspace.dialogs
const sessionViews: DialogName[] = ['details', 'form', 'repeat', 'complete', 'notes', 'reset-progress', 'delete']
</script>

<template>
  <PwaNotice />
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>

  <SessionDialog v-if="modal && sessionViews.includes(modal)" />
  <ClearSessionsDialog v-else-if="modal === 'delete-day' || modal === 'examples'" />
  <CopyWeekDialog v-else-if="modal === 'copy-week'" />
  <ImportDialog v-else-if="modal === 'import'" />
  <ShareDayDialog v-else-if="modal === 'share-day'" />
</template>
