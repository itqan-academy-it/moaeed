<script setup>
import ShareDay from './ShareDay.vue'
import { useWorkspace } from '~/composables/useWorkspace.ts'
import ScheduleDialog from '~/components/shared/ScheduleDialog.vue'

const { state, calendar, dialogs } = useWorkspace()
const { user, timeZones, canEdit } = state
const { dateCalendar, weeklySessions } = calendar
const { day: dayToShare } = dialogs
</script>

<template>
  <ScheduleDialog title="رسالة واتساب">
    <ShareDay :day-to-share="dayToShare" :user="user"
      :weekly-sessions="weeklySessions" :time-zones="timeZones" :can-edit="canEdit" :date-calendar="dateCalendar" />
  </ScheduleDialog>
</template>
