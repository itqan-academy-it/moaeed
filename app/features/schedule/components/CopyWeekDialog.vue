<script setup>
import { addDays, longDate } from '#shared/utils/calendar.js'
import { useWeekCopy } from '../composables/useWeekCopy.ts'
import { useWorkspace } from '~/composables/useWorkspace.ts'
import ScheduleDialog from '~/components/shared/ScheduleDialog.vue'

const { state, calendar, dialogs } = useWorkspace()
const { sessions, applyChange, canEdit, busy, ready, writeError, cloudConfigured, refresh } = state
const { firstDay, dates, sourceSessions, dateRanges, dateCalendar, showSessionDate } = calendar
const { closeModal } = dialogs
const { copyDate, earliestCopyDate, copyWeek, destinationSessions, copySelectedWeek } = useWeekCopy({
  sessions, firstDay, dates, sourceSessions, applyChange, canEdit, busy, ready, writeError, cloudConfigured, refresh,
})
copyDate.value = earliestCopyDate.value

async function submit() {
  const date = await copySelectedWeek()
  if (!date) return
  showSessionDate(date)
  closeModal()
}
</script>

<template>
  <ScheduleDialog title="نسخ حلقات الأسبوع">
    <form class="account-form" @submit.prevent="submit">
      <p>الأسبوع المنسوخ: {{ dateRanges[0] }} (كل الغرف، عدد الحلقات: {{ sourceSessions.length }})</p>
      <label>اختر أي تاريخ في أسبوع لاحق للأسبوع المنسوخ<input v-model="copyDate" type="date" :min="earliestCopyDate" :disabled="busy" required /></label>
      <div v-if="copyWeek" aria-live="polite">
        <strong>الأسبوع المستهدف: من {{ longDate(copyWeek, dateCalendar) }} إلى {{ longDate(addDays(copyWeek, 6), dateCalendar) }}</strong>
        <p v-if="destinationSessions.length" class="storage-error">تنبيه: عدد الحلقات الموجودة في هذا الأسبوع هو {{ destinationSessions.length }}. سيُحذف جميعها من كل الغرف وتُستبدل بحلقات الأسبوع المنسوخ.</p>
        <p v-else>لا توجد حلقات في الأسبوع المستهدف.</p>
      </div>
      <button class="button primary" :disabled="busy || !ready || !copyWeek || !sourceSessions.length">
        {{ destinationSessions.length ? 'تأكيد استبدال حلقات الأسبوع' : 'نسخ الحلقات' }}
      </button>
    </form>
  </ScheduleDialog>
</template>
