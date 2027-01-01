<script setup lang="ts">
import type { DialogName } from '../composables/useDialogs.ts'
import { provideWorkspace } from '../composables/useWorkspace.ts'
import ScheduleHeader from '../features/schedule/components/ScheduleHeader.vue'
import SchedulePage from '../features/schedule/components/SchedulePage.vue'
import CopyWeekDialog from '../features/schedule/components/CopyWeekDialog.vue'
import ImportDialog from '../features/schedule/components/ImportDialog.vue'
import SignInDialog from '../features/auth/components/SignInDialog.vue'
import RoomsDialog from '../features/rooms/components/RoomsDialog.vue'
import SessionDialog from '../features/sessions/components/SessionDialog.vue'
import ClearSessionsDialog from '../features/sessions/components/ClearSessionsDialog.vue'
import SettingsDialog from '../features/settings/components/SettingsDialog.vue'
import ShareDayDialog from '../features/sharing/components/ShareDayDialog.vue'
import TeachersDialog from '../features/teachers/components/TeachersDialog.vue'

const { dialogs } = provideWorkspace()
const { modal } = dialogs
const sessionViews: DialogName[] = ['details', 'form', 'repeat', 'complete', 'notes', 'reset-progress', 'delete']
</script>

<template>
  <ScheduleHeader />
  <SchedulePage />

  <SessionDialog v-if="modal && sessionViews.includes(modal)" />
  <ClearSessionsDialog v-else-if="modal === 'delete-day' || modal === 'examples'" />
  <CopyWeekDialog v-else-if="modal === 'copy-week'" />
  <ImportDialog v-else-if="modal === 'import'" />
  <SignInDialog v-else-if="modal === 'sign-in'" />
  <RoomsDialog v-else-if="modal === 'rooms'" />
  <TeachersDialog v-else-if="modal === 'teachers'" />
  <SettingsDialog v-else-if="modal === 'settings'" />
  <ShareDayDialog v-else-if="modal === 'share-day'" />
</template>
