<script setup>
import { provideWorkspace } from './modules/schedule/workspace.js'
import ScheduleHeader from './modules/schedule/ScheduleHeader.vue'
import SchedulePage from './modules/schedule/SchedulePage.vue'
import CopyWeekDialog from './modules/schedule/CopyWeekDialog.vue'
import ImportDialog from './modules/schedule/ImportDialog.vue'
import SignInDialog from './modules/auth/SignInDialog.vue'
import RoomsDialog from './modules/rooms/RoomsDialog.vue'
import SessionDialog from './modules/sessions/SessionDialog.vue'
import ClearSessionsDialog from './modules/sessions/ClearSessionsDialog.vue'
import SettingsDialog from './modules/settings/SettingsDialog.vue'
import ShareDayDialog from './modules/sharing/ShareDayDialog.vue'
import TeachersDialog from './modules/teachers/TeachersDialog.vue'

const { dialogs } = provideWorkspace()
const { modal } = dialogs
const sessionViews = ['details', 'form', 'repeat', 'complete', 'notes', 'reset-progress', 'delete']
</script>

<template>
  <ScheduleHeader />
  <SchedulePage />

  <SessionDialog v-if="sessionViews.includes(modal)" />
  <ClearSessionsDialog v-else-if="modal === 'delete-day' || modal === 'examples'" />
  <CopyWeekDialog v-else-if="modal === 'copy-week'" />
  <ImportDialog v-else-if="modal === 'import'" />
  <SignInDialog v-else-if="modal === 'sign-in'" />
  <RoomsDialog v-else-if="modal === 'rooms'" />
  <TeachersDialog v-else-if="modal === 'teachers'" />
  <SettingsDialog v-else-if="modal === 'settings'" />
  <ShareDayDialog v-else-if="modal === 'share-day'" />
</template>
