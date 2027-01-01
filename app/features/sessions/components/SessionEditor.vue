<script setup>
import { nextTick, onMounted, ref } from 'vue'
import { dateKey } from '#shared/utils/calendar.js'
import { useTeachers } from '~/features/teachers/composables/useTeachers.ts'
import { useSessionEditor } from '../composables/useSessionEditor.ts'
import SessionForm from './SessionForm.vue'
import { useWorkspace } from '~/composables/useWorkspace.ts'

const props = defineProps({ selected: Object })
const { state, calendar, dialogs } = useWorkspace()
const { cloudConfigured, timeZones, roomOptions, browserZoneLabel, applyChange, busy, saving, ready } = state
const {
  roomFilter, dateCalendar, isNarrow, view, activeDate, isCurrentWeek, today, firstDay, showSessionDate,
} = calendar
const { slot, selectedId, closeModal } = dialogs
const { teachers, teachersLoading, teachersError, refreshTeachers } = useTeachers()
const sessionForm = ref(null)
const { draft, draftTiming, teacherPreview, formError, startDraft, saveSession } =
  useSessionEditor({ teachers, timeZones, cloudConfigured, roomOptions, roomFilter, applyChange })

const defaultDate = isNarrow.value && view.value === 'week'
  ? activeDate.value.key
  : dateKey(isCurrentWeek.value ? today.value : firstDay.value)
startDraft(props.selected, slot.value?.date ?? defaultDate, slot.value?.start ?? '09:00')

onMounted(async () => {
  await nextTick()
  if (!isNarrow.value) sessionForm.value?.focus()
})

async function submit() {
  const date = await saveSession(selectedId.value !== null)
  if (!date) return
  showSessionDate(date)
  closeModal()
}
</script>

<template>
  <SessionForm ref="sessionForm" v-model:draft="draft" v-model:error="formError"
    :selected="selected" :draft-timing="draftTiming" :teachers="teachers" :room-options="roomOptions"
    :date-calendar="dateCalendar" :browser-zone-label="browserZoneLabel" :teachers-error="teachersError"
    :teacher-preview="teacherPreview" :cloud-configured="cloudConfigured" :teachers-loading="teachersLoading"
    :saving="saving" :busy="busy" :ready="ready" @retry="refreshTeachers" @cancel="closeModal"
    @save="submit" />
</template>
