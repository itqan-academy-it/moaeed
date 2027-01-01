import { hourHeight, layoutDay } from '../utils/layoutDay.ts'
import type { Ref } from 'vue'
import type { CalendarDay, Session } from '#shared/types/schedule.ts'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import {
  addDays, compareSessionTimes, dateKey, dayNames, dayOfMonth, hijriCalendar,
  longDate, minutes, minutesPerDay, normalizeName, sessionEndMinutes, weekLabel, weekStart,
} from '#shared/utils/calendar.js'

type CalendarOptions = {
  sessions: Readonly<Ref<Session[]>>
  firstDay: Ref<Date>
  today: Ref<Date>
  roomOptions: Readonly<Ref<string[]>>
}

export function useCalendar({ sessions, firstDay, today, roomOptions }: CalendarOptions) {
  const dateCalendar = ref('gregory')
  const alternateCalendar = computed(() => dateCalendar.value === hijriCalendar ? 'gregory' : hijriCalendar)
  const narrowScreen = window.matchMedia('(max-width: 900px)')
  const isNarrow = ref(narrowScreen.matches)
  const view = ref<'week' | 'list'>('week')
  const chosenDay = ref<string | null>(null)
  const roomFilter = ref<string | null>(null)
  const staffSearch = ref('')
  const staffQuery = computed(() => normalizeName(staffSearch.value))
  const hasFilters = computed(() => roomFilter.value !== null || Boolean(staffQuery.value))

  const todayKey = computed(() => dateKey(today.value))
  const isCurrentWeek = computed(() => dateKey(firstDay.value) === dateKey(weekStart(today.value)))
  const dates = computed<CalendarDay[]>(() => dayNames.map((name, index) => {
    const date = addDays(firstDay.value, index)
    return { name, date, key: dateKey(date), number: dayOfMonth(date, dateCalendar.value), label: longDate(date, dateCalendar.value) }
  }))
  const dateRanges = computed(() => {
    const first = firstDay.value
    const last = addDays(first, 6)
    return [weekLabel(first, last, dateCalendar.value), weekLabel(first, last, alternateCalendar.value)]
  })
  // Week replacement includes every room, even when the visible schedule is filtered.
  const sourceSessions = computed(() => {
    const keys = new Set(dates.value.map(day => day.key))
    return sessions.value.filter(session => keys.has(session.date))
  })
  const weeklySessions = computed(() => sourceSessions.value
    .filter(session => roomFilter.value === null || (session.room || '') === roomFilter.value)
    .sort(compareSessionTimes))
  const visibleSessions = computed(() => {
    const query = staffQuery.value
    if (!query) return weeklySessions.value
    return weeklySessions.value.filter(({ teacher, coordinator }) =>
      normalizeName(teacher).includes(query) || normalizeName(coordinator).includes(query))
  })
  const firstHour = computed(() => visibleSessions.value.reduce(
    (earliest, session) => Math.min(earliest, Math.floor(minutes(session.start) / 60)), 8,
  ))
  const lastHour = computed(() => visibleSessions.value.reduce(
    (latest, session) => Math.max(latest, Math.ceil(Math.min(sessionEndMinutes(session), minutesPerDay) / 60)), 17,
  ))
  const hours = computed(() => Array.from(
    { length: lastHour.value - firstHour.value }, (_, index) => firstHour.value + index,
  ))
  const timelineHeight = computed(() => hours.value.length * hourHeight)
  const days = computed(() => {
    const byDate = new Map<string, Session[]>()
    for (const session of visibleSessions.value) {
      const entries = byDate.get(session.date)
      if (entries) entries.push(session)
      else byDate.set(session.date, [session])
    }
    return dates.value.map(day => ({ ...day, entries: byDate.get(day.key) ?? [] }))
  })
  const agendaDays = computed(() => days.value.filter(day => day.entries.length))
  const activeDate = computed(() => {
    const day = days.value.find(day => day.key === chosenDay.value)
      ?? days.value.find(day => day.key === todayKey.value)
      ?? days.value[0]!
    return staffQuery.value && !day.entries.length ? agendaDays.value[0] ?? day : day
  })
  // Only WeekView reads this computed value. Mobile needs blocks for one day.
  const calendarDays = computed(() => {
    const displayed = isNarrow.value ? [activeDate.value] : days.value
    return displayed.map(day => ({
      ...day,
      blocks: layoutDay(day.entries, firstHour.value, timelineHeight.value),
    }))
  })
  const daySessionCounts = computed(() => {
    const counts = new Map()
    for (const session of sessions.value) counts.set(session.date, (counts.get(session.date) ?? 0) + 1)
    return counts
  })
  const hasExamples = computed(() => sessions.value.some(session => session.demo))
  const summary = computed(() => {
    const count = visibleSessions.value.length
    const week = isCurrentWeek.value ? 'هذا الأسبوع' : 'في الأسبوع المحدد'
    if (count === 0) return hasFilters.value ? `لا توجد حلقات مطابقة ${week}` : `لا توجد حلقات مجدولة ${week}`
    if (count === 1) return `حلقة واحدة مجدولة ${week}`
    if (count === 2) return `حلقتان مجدولتان ${week}`
    return count <= 10 ? `${count} حلقات مجدولة ${week}` : `${count} حلقة مجدولة ${week}`
  })
  watch(roomOptions, rooms => {
    if (roomFilter.value && !rooms.includes(roomFilter.value)) roomFilter.value = null
  })

  function updateScreen(event: MediaQueryListEvent) {
    isNarrow.value = event.matches
  }

  onMounted(() => narrowScreen.addEventListener('change', updateScreen))
  onUnmounted(() => narrowScreen.removeEventListener('change', updateScreen))

  function goToToday() {
    today.value = new Date()
    firstDay.value = weekStart(today.value)
    chosenDay.value = todayKey.value
  }

  function showSessionDate(date: string) {
    firstDay.value = weekStart(new Date(`${date}T12:00:00`))
    chosenDay.value = date
  }

  return {
    dateCalendar, alternateCalendar, isNarrow, view, chosenDay, roomFilter, staffSearch,
    staffQuery, hasFilters, todayKey, isCurrentWeek, dates, dateRanges, weeklySessions, visibleSessions,
    hours, timelineHeight, days, agendaDays, activeDate, calendarDays, daySessionCounts, summary, hasExamples,
    goToToday, showSessionDate, sourceSessions,
  }
}
