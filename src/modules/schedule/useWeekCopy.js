import { computed, ref } from 'vue'
import { addDays, copySessionToDate, dateKey, weekStart } from '../../shared/calendar.js'
import { replaceWeek } from '../sessions/api.ts'

export function useWeekCopy({ sessions, firstDay, dates, sourceSessions, applyChange, canEdit, busy, ready, writeError, cloudConfigured, refresh }) {
  const copyDate = ref('')
  const earliestCopyDate = computed(() => dateKey(addDays(firstDay.value, 7)))
  const copyWeek = computed(() => copyDate.value && copyDate.value >= earliestCopyDate.value
    ? weekStart(new Date(`${copyDate.value}T12:00:00`)) : null)
  const destinationSessions = computed(() => copyWeek.value ? sessions.value.filter(session =>
    session.date >= dateKey(copyWeek.value) && session.date <= dateKey(addDays(copyWeek.value, 6))) : [])

  async function copySelectedWeek() {
    if (!copyWeek.value || !sourceSessions.value.length || !canEdit.value || busy.value || !ready.value) return
    const target = dateKey(copyWeek.value)
    const targetDates = new Map(dates.value.map((day, index) => [day.key, dateKey(addDays(copyWeek.value, index))]))
    const copies = sourceSessions.value.map(session => copySessionToDate(session, targetDates.get(session.date)))
    if (copies.some(copy => !copy)) {
      writeError.value = 'يوجد موعد غير متاح في الأسبوع المستهدف بسبب تغيير الساعة. اختر أسبوعًا آخر أو عدّل الموعد.'
      return
    }
    const replaced = new Set(destinationSessions.value.map(session => session.id))
    const saved = await applyChange(state => ({
      ...state,
      sessions: [...state.sessions.filter(session => !replaced.has(session.id)), ...copies.map(session => ({
        ...session, id: crypto.randomUUID(),
      }))],
    }), client => replaceWeek(client, dateKey(firstDay.value), target, [...replaced]))
    if (!saved) {
      if (cloudConfigured) await refresh()
      return
    }
    return target
  }

  return { copyDate, earliestCopyDate, copyWeek, destinationSessions, copySelectedWeek }
}
