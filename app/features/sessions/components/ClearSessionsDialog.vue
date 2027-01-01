<script setup>
import { computed } from 'vue'
import { Trash2 } from 'lucide-vue-next'
import { longDate } from '#shared/utils/calendar.js'
import { useSessionActions } from '../composables/useSessionActions.ts'
import { useWorkspace } from '~/composables/useWorkspace.ts'
import ScheduleDialog from '~/components/shared/ScheduleDialog.vue'

const { state, calendar, dialogs } = useWorkspace()
const { applyChange, busy, saving, ready, canEdit } = state
const { dateCalendar, daySessionCounts, showSessionDate } = calendar
const { modal, day: dayToDelete, closeModal } = dialogs
const deleteDayCount = computed(() => daySessionCounts.value.get(dayToDelete.value?.key) ?? 0)
const { removeDaySessions, removeExamples } =
  useSessionActions({ applyChange, busy, ready, canEdit, showSessionDate, closeModal })
</script>

<template>
  <ScheduleDialog :title="dayToDelete ? 'حذف حلقات اليوم' : 'مسح الحلقات التجريبية'">
    <template v-if="dayToDelete">
      <p>حذف جميع الحلقات يوم <time :datetime="dayToDelete.key">{{ longDate(dayToDelete.date, dateCalendar) }}</time>؟
      </p>
      <p class="date-secondary">إجمالي الحلقات في جميع الغرف ({{ deleteDayCount }})</p>
      <div class="dialog-actions">
        <button type="button" class="button danger" :disabled="busy || !ready || !deleteDayCount"
          @click="deleteDayCount && removeDaySessions(dayToDelete.key)">
          <Trash2 :size="16" /> حذف جميع الحلقات
        </button>
        <button type="button" class="button secondary" :disabled="saving" @click="closeModal">إلغاء</button>
      </div>
    </template>
    <template v-else-if="modal === 'examples'">
      <p class="confirm-copy">هل تريدين مسح جميع الحلقات التجريبية من الجدول؟</p>
      <div class="dialog-actions">
        <button type="button" class="button primary" :disabled="busy || !ready"
          @click="removeExamples">مسح الحلقات التجريبية</button>
        <button type="button" class="button secondary" :disabled="saving" @click="closeModal">إلغاء</button>
      </div>
    </template>
  </ScheduleDialog>
</template>
