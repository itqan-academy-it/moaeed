<script setup>
import { computed, watch } from 'vue'
import SessionEditor from './SessionEditor.vue'
import SessionDetails from './SessionDetails.vue'
import RepeatSession from './RepeatSession.vue'
import ProgressForm from './ProgressForm.vue'
import { useProgress } from '../composables/useProgress.ts'
import { useSessionActions } from '../composables/useSessionActions.ts'
import { useWorkspace } from '~/composables/useWorkspace.ts'
import ScheduleDialog from '~/components/shared/ScheduleDialog.vue'

const { state, calendar, dialogs } = useWorkspace()
const { sessions, busy, ready, saving, canEdit, applyChange, browserZoneLabel } = state
const { dateCalendar, alternateCalendar, showSessionDate } = calendar
const { modal, selectedId, openModal, closeModal, openForm } = dialogs
const selected = computed(() => sessions.value.find(session => session.id === selectedId.value))
const selectedDate = computed(() => selected.value ? new Date(`${selected.value.date}T12:00:00`) : null)
const { saveCopies, removeSession } =
  useSessionActions({ applyChange, busy, ready, canEdit, showSessionDate, closeModal })
const { progressNotes, progressNotice, openProgress, saveProgress } =
  useProgress({ selected, busy, ready, canEdit, applyChange, modal, openModal, closeModal })

const title = computed(() => {
  if (modal.value === 'form') return selectedId.value ? 'تعديل الحلقة' : 'إضافة حلقة'
  if (modal.value === 'complete') return 'إتمام الحلقة'
  if (modal.value === 'notes') return selected.value?.notes ? 'تعديل الملاحظات' : 'إضافة ملاحظات'
  if (modal.value === 'reset-progress') return 'إعادة ضبط الحلقة'
  if (modal.value === 'delete') return 'حذف الحلقة'
  if (modal.value === 'repeat') return 'تكرار الحلقة'
  return selected.value?.title
})

watch(selected, session => {
  if (!session && modal.value !== 'form') closeModal()
})
</script>

<template>
  <ScheduleDialog :title="title">
    <SessionEditor v-if="modal === 'form'" :selected="selected" />

    <SessionDetails v-else-if="modal === 'details' && selected" :selected="selected" :selected-date="selectedDate"
      :date-calendar="dateCalendar" :alternate-calendar="alternateCalendar" :browser-zone-label="browserZoneLabel"
      :progress-notice="progressNotice" :can-edit="canEdit" :busy="busy" :ready="ready"
      @progress="openProgress" @edit="openForm" @open="openModal" />

    <ProgressForm v-else-if="selected && canEdit && ['complete', 'notes', 'reset-progress'].includes(modal)"
      v-model="progressNotes" :modal="modal" :selected="selected" :selected-date="selectedDate"
      :date-calendar="dateCalendar" :busy="busy" :saving="saving" :ready="ready"
      @save="saveProgress" @cancel="openModal('details')" />

    <RepeatSession v-else-if="modal === 'repeat' && selected" :selected="selected" :sessions="sessions"
      :selected-date="selectedDate" :busy="busy" :ready="ready" :date-calendar="dateCalendar"
      @edit="openForm" @save="saveCopies" />

    <template v-else-if="modal === 'delete' && selected">
      <p class="confirm-copy">هل تريدين حذف حلقة «{{ selected.title }}» من الجدول؟</p>
      <div class="dialog-actions">
        <button type="button" class="button primary" :disabled="busy || !ready"
          @click="removeSession(selectedId)">حذف الحلقة</button>
        <button type="button" class="button secondary" :disabled="saving" @click="openModal('details')">إلغاء</button>
      </div>
    </template>
  </ScheduleDialog>
</template>
