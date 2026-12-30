<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import {
  ArrowUpRight, BellRing, BookOpen, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, Clock3, Columns3,
  Copy, DoorOpen, Globe2, GraduationCap, Link2, List, MessageCircle, NotebookPen, Pencil, Plus, RefreshCw, Repeat2,
  RotateCcw, Search, Settings, ShieldCheck, Trash2, UserRound, UsersRound, X,
} from 'lucide-vue-next'
import itqanLogo from './assets/itqan-logo.png'
import quranStudyHero from './assets/itqan-quran-hero.webp'
import {
  addDays, compareSessionTimes, copySessionToDate, dateKey, dayNames, dayOfMonth, endDayLabel, endDayOffset, formatTime, hasAssignedTeacher, hijriCalendar,
  hourHeight, layoutDay, longDate, minutes, minutesPerDay, normalizeName, normalizeSessionColor, roomUrl, sessionColors,
  sessionDuration, sessionEndMinutes, sessionEndsNextDay, sessionSeriesId, timingFromInput, toClockTime, toStoredTime, weekLabel, weekStart,
} from './calendar.js'
import {
  changeRoom, createRoom, deleteExamples, deleteSession, deleteSessionsOnDate, readTeachers, replaceWeek, writeSession, writeSessionCopies, writeSessionProgress,
} from './cloudSchedule.js'
import RoomManager from './RoomManager.vue'
import ReminderSettings from './ReminderSettings.vue'
import TeacherManager from './TeacherManager.vue'
import TimeZoneSettings from './TimeZoneSettings.vue'
import { useSchedule } from './useSchedule.js'
import { browserTimeZone, zonedTime, zoneOption } from './timeZones.js'
import { formatWhatsAppDay } from './whatsapp.js'

const viewerModals = ['details', 'sign-in', 'share-day']
const repeatIntervals = [{ days: 1, label: 'اليوم التالي' }, { days: 7, label: 'الأسبوع التالي' }]
const pendingTeacherLabel = 'المعلّم غير محدّد'
const today = ref(new Date())
const firstDay = ref(weekStart(today.value))
const dateCalendar = ref('gregory')
const alternateCalendar = computed(() => dateCalendar.value === hijriCalendar ? 'gregory' : hijriCalendar)
const narrowScreen = window.matchMedia('(max-width: 900px)')
const isNarrow = ref(narrowScreen.matches)
const view = ref('week')
const chosenDay = ref(null)
const modal = ref(null)
const settingsSection = ref('reminders')
const {
  schedule, storageError, cloudConfigured, configurationError, user, authBusy, authError,
  ready, canEdit, busy, saving, loadError, writeError, canImport, signIn, signOut, refresh, applyChange, importLocal,
} = useSchedule(firstDay.value, () => modal.value !== null && !viewerModals.includes(modal.value))
const sessions = computed(() => schedule.value.sessions)
const timeZones = computed(() => schedule.value.timeZones ?? [])
const browserZoneLabel = computed(() => timeZones.value.find(zone => zone.iana_name === browserTimeZone)?.label ?? browserTimeZone)
const roomOptions = computed(() => schedule.value.rooms)
const assignedRooms = computed(() => new Set(sessions.value.map(session => session.room)))
const canManageTeachers = computed(() => cloudConfigured && canEdit.value)
const teacherEditor = ref(null)
const teachers = ref([])
const teachersLoading = ref(false)
const teachersError = ref('')
const zoneUsage = computed(() => {
  const assigned = new Set(sessions.value.map(session => session.teacherId))
  const usage = new Map()
  for (const teacher of teachers.value) {
    if (assigned.has(teacher.id)) usage.set(teacher.time_zone, 'sessions')
    else if (!usage.has(teacher.time_zone)) usage.set(teacher.time_zone, 'teachers')
  }
  return usage
})
let teacherLoadVersion = 0
const roomFilter = ref(null)
const staffSearch = ref('')
const staffSearchField = ref(null)
const staffQuery = computed(() => normalizeName(staffSearch.value))
const hasFilters = computed(() => roomFilter.value !== null || Boolean(staffQuery.value))
const dialog = ref(null)
const sessionTitle = ref(null)
const selectedId = ref(null)
const progressNotes = ref('')
const progressNotice = ref('')
const notesField = ref(null)
const repeatWeekOffset = ref(7)
const copyDate = ref('')
const earliestCopyDate = computed(() => dateKey(addDays(firstDay.value, 7)))
const copyWeek = computed(() => copyDate.value && copyDate.value >= earliestCopyDate.value
  ? weekStart(new Date(`${copyDate.value}T12:00:00`)) : null)
const repeatSelection = ref([])
const dayToDelete = ref(null)
const dayToShare = ref(null)
const messageZoneId = ref('')
const includeNotes = ref(false)
const includeStatus = ref(false)
const messageZone = computed(() => timeZones.value.find(zone => zone.id === messageZoneId.value))
const messageField = ref(null)
const copyStatus = ref('')
const draft = ref({})
const draftTeacher = computed(() => teachers.value.find(teacher => teacher.id === draft.value.teacherId))
const draftTiming = computed(() => {
  const { date, start, durationHours, durationMinutes, startsAt } = draft.value
  if (!start || start.hour === '' || start.minute === '') return null
  if (!Number.isInteger(durationHours) || durationHours < 0 || !Number.isInteger(durationMinutes) || durationMinutes < 0 || durationMinutes > 59) return null

  return timingFromInput(date, toStoredTime(start), durationHours * 60 + durationMinutes, startsAt)
})
const teacherPreview = computed(() => {
  if (draft.value.teacherPending || !draftTiming.value || !draftTeacher.value) return ''
  const zone = timeZones.value.find(zone => zone.id === draftTeacher.value.time_zone)
  if (!zone) return ''
  const local = zonedTime(draftTiming.value.startsAt, zone)
  const day = longDate(new Date(`${local.date}T12:00:00`))
  return `موعد المعلّم بتوقيت ${zone.label} يوم ${day}، ${formatTime(local.time)}`
})
const formError = ref('')
const email = ref('')
const password = ref('')

const todayKey = computed(() => dateKey(today.value))
const isCurrentWeek = computed(() => dateKey(firstDay.value) === dateKey(weekStart(today.value)))
const dates = computed(() => dayNames.map((name, index) => {
  const date = addDays(firstDay.value, index)
  return { name, date, key: dateKey(date), number: dayOfMonth(date, dateCalendar.value), label: longDate(date, dateCalendar.value) }
}))
const dateRanges = computed(() => {
  const first = dates.value[0].date
  const last = dates.value[6].date
  return [weekLabel(first, last, dateCalendar.value), weekLabel(first, last, alternateCalendar.value)]
})
const weeklySessions = computed(() => {
  const keys = new Set(dates.value.map(day => day.key))
  return sessions.value.filter(session => keys.has(session.date)
    && (roomFilter.value === null || (session.room || '') === roomFilter.value))
    .sort(compareSessionTimes)
})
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
const days = computed(() => dates.value.map(day => {
  const entries = visibleSessions.value.filter(session => session.date === day.key)
  return { ...day, entries, blocks: layoutDay(entries, firstHour.value, timelineHeight.value) }
}))
const agendaDays = computed(() => days.value.filter(day => day.entries.length))
const activeDate = computed(() => {
  const day = days.value.find(day => day.key === chosenDay.value)
    ?? days.value.find(day => day.key === todayKey.value)
    ?? days.value[0]
  return staffQuery.value && !day.entries.length ? agendaDays.value[0] ?? day : day
})
const calendarDays = computed(() => isNarrow.value ? days.value.filter(day => day.key === activeDate.value.key) : days.value)
const selected = computed(() => sessions.value.find(session => session.id === selectedId.value))
const selectedDate = computed(() => selected.value ? new Date(`${selected.value.date}T12:00:00`) : null)
const repeatDatesUsed = computed(() => {
  if (!selected.value) return new Set()
  const series = sessionSeriesId(selected.value.id)
  return new Set(sessions.value.filter(session => sessionSeriesId(session.id) === series).map(session => session.date))
})
const repeatOptions = computed(() => selected.value ? repeatIntervals.map(({ days, label }) =>
  makeRepeatOption(addDays(selectedDate.value, days), label)) : [])
const repeatWeekStart = computed(() => selectedDate.value ? addDays(weekStart(selectedDate.value), repeatWeekOffset.value) : null)
const repeatWeekDays = computed(() => repeatWeekStart.value ? dayNames.map((name, index) =>
  makeRepeatOption(addDays(repeatWeekStart.value, index), name)) : [])
const availableRepeatDays = computed(() => repeatWeekDays.value.filter(day => day.copy && !day.exists))
const selectedCopies = computed(() => availableRepeatDays.value.filter(day => repeatSelection.value.includes(day.copy.date)).map(day => day.copy))
const allRepeatDaysSelected = computed(() => availableRepeatDays.value.length > 0 && selectedCopies.value.length === availableRepeatDays.value.length)
const daySessionCounts = computed(() => {
  const counts = new Map()
  for (const session of sessions.value) counts.set(session.date, (counts.get(session.date) ?? 0) + 1)
  return counts
})
const deleteDayCount = computed(() => daySessionCounts.value.get(dayToDelete.value?.key) ?? 0)
const shareableDays = computed(() => new Set(weeklySessions.value.filter(hasAssignedTeacher).map(session => session.date)))
const whatsAppMessage = computed(() => dayToShare.value && messageZone.value
  ? formatWhatsAppDay(dayToShare.value, weeklySessions.value, messageZone.value, {
    includeNotes: canEdit.value && includeNotes.value, includeStatus: canEdit.value && includeStatus.value,
  }) : '')
watch(whatsAppMessage, () => { copyStatus.value = '' })
const hasExamples = computed(() => sessions.value.some(session => session.demo))
const summary = computed(() => {
  const count = visibleSessions.value.length
  const week = isCurrentWeek.value ? 'هذا الأسبوع' : 'في الأسبوع المحدد'
  if (count === 0) return hasFilters.value ? `لا توجد حلقات مطابقة ${week}` : `لا توجد حلقات مجدولة ${week}`
  if (count === 1) return `حلقة واحدة مجدولة ${week}`
  if (count === 2) return `حلقتان مجدولتان ${week}`
  return count <= 10 ? `${count} حلقات مجدولة ${week}` : `${count} حلقة مجدولة ${week}`
})
const modalTitle = computed(() => {
  if (modal.value === 'copy-week') return 'نسخ حلقات الأسبوع'
  if (modal.value === 'form') return selectedId.value ? 'تعديل الحلقة' : 'إضافة حلقة'
  if (modal.value === 'complete') return 'إتمام الحلقة'
  if (modal.value === 'notes') return selected.value?.notes ? 'تعديل الملاحظات' : 'إضافة ملاحظات'
  if (modal.value === 'reset-progress') return 'إعادة ضبط الحلقة'
  if (modal.value === 'delete') return 'حذف الحلقة'
  if (modal.value === 'examples') return 'مسح الحلقات التجريبية'
  if (modal.value === 'rooms') return 'إدارة الغرف'
  if (modal.value === 'teachers') {
    if (!teacherEditor.value) return 'إدارة المعلّمين'
    return teacherEditor.value.id ? 'تعديل بيانات المعلّم' : 'إضافة معلّم جديد'
  }
  if (modal.value === 'settings') return 'الإعدادات'
  if (modal.value === 'import') return 'استيراد الجدول المحلي'
  if (modal.value === 'sign-in') return 'تسجيل الدخول'
  if (modal.value === 'repeat') return 'تكرار الحلقة'
  if (modal.value === 'delete-day') return 'حذف حلقات اليوم'
  if (modal.value === 'share-day') return 'رسالة واتساب'
  return selected.value?.title
})

watch(canEdit, allowed => {
  if (!allowed && modal.value && !viewerModals.includes(modal.value)) dialog.value?.close()
})
watch(user, account => {
  if (!account && modal.value === 'share-day') dialog.value?.close()
})
watch(selected, session => {
  if (!session && ['details', 'repeat', 'complete', 'notes', 'reset-progress'].includes(modal.value)) dialog.value?.close()
})
watch(roomOptions, rooms => {
  if (roomFilter.value && !rooms.includes(roomFilter.value)) roomFilter.value = null
})
watch([modal, canManageTeachers, user, settingsSection], ([kind, allowed, account, section], [, , previousAccount]) => {
  if (!allowed || account?.id !== previousAccount?.id) {
    teacherLoadVersion++
    teachers.value = []
    teachersLoading.value = false
    teachersError.value = ''
  }
  if (allowed && (kind === 'teachers' || kind === 'form' || (kind === 'settings' && section === 'zones'))) refreshTeachers()
})

async function refreshTeachers() {
  if (!canManageTeachers.value) return
  const version = ++teacherLoadVersion
  teachersLoading.value = true
  teachersError.value = ''
  try {
    const directory = await readTeachers()
    if (version === teacherLoadVersion) teachers.value = directory
  } catch {
    if (version === teacherLoadVersion) teachersError.value = 'تعذّر تحميل قائمة المعلّمين.'
  } finally {
    if (version === teacherLoadVersion) teachersLoading.value = false
  }
}

async function refreshAfterTeacherChange(scheduleChanged) {
  await Promise.all([refreshTeachers(), scheduleChanged ? refresh() : null])
}

function clearStaffSearch() {
  staffSearch.value = ''
  staffSearchField.value?.focus()
}

function updateScreen(event) {
  isNarrow.value = event.matches
}

onMounted(() => narrowScreen.addEventListener('change', updateScreen))
onUnmounted(() => narrowScreen.removeEventListener('change', updateScreen))

async function logIn() {
  if (await signIn(email.value.trim(), password.value) && modal.value === 'sign-in') closeModal()
}

function goToToday() {
  today.value = new Date()
  firstDay.value = weekStart(today.value)
  chosenDay.value = todayKey.value
}

async function openModal(kind) {
  if (!canEdit.value && !viewerModals.includes(kind)) return
  if (['teachers', 'settings'].includes(kind) && !canManageTeachers.value) return
  if (kind === 'copy-week') copyDate.value = earliestCopyDate.value
  if (kind === 'sign-in') authError.value = ''
  if (kind === 'settings') settingsSection.value = 'reminders'
  if (kind === 'repeat') {
    repeatWeekOffset.value = 7
    repeatSelection.value = []
  }
  writeError.value = ''
  modal.value = kind
  await nextTick()
  if (modal.value !== kind) return
  if (!dialog.value.open) dialog.value.showModal()
  if (kind === 'form' && !isNarrow.value) sessionTitle.value?.focus()
  if (kind === 'notes') notesField.value?.focus()
}

function openForm(session = null, { date, start = '09:00' } = {}) {
  selectedId.value = session?.id ?? null
  const defaultDate = isNarrow.value && view.value === 'week' ? activeDate.value.key : dateKey(isCurrentWeek.value ? today.value : firstDay.value)
  const duration = session ? sessionDuration(session) : 60
  draft.value = {
    title: '', date: date ?? defaultDate,
    teacher: '', teacherId: null, coordinator: '', link: '',
    ...session,
    id: session?.id ?? globalThis.crypto?.randomUUID?.() ?? String(Date.now()),
    teacherPending: Boolean(session && !hasAssignedTeacher(session)),
    room: session ? session.room || '' : roomFilter.value ?? '',
    color: session ? normalizeSessionColor(session.color) : 'sage',
    start: toClockTime(session?.start ?? start),
    durationHours: Math.floor(duration / 60),
    durationMinutes: duration % 60,
  }
  formError.value = ''
  openModal('form')
}

function openSessionModal(session, kind = 'details') {
  selectedId.value = session.id
  progressNotice.value = ''
  openModal(kind)
}

function openProgress(kind) {
  progressNotes.value = selected.value.notes ?? ''
  progressNotice.value = ''
  openModal(kind)
}

async function saveProgress() {
  if (!selected.value || busy.value || !ready.value || !canEdit.value) return
  const session = selected.value
  const reset = modal.value === 'reset-progress'
  const complete = modal.value === 'complete'
  const progress = {
    completed: !reset && (complete || Boolean(session.completed)),
    notes: reset ? '' : progressNotes.value.trim(),
  }
  const saved = await applyChange(
    state => ({
      ...state, sessions: state.sessions.map(item => item.id === session.id ? { ...item, ...progress } : item),
    }),
    () => writeSessionProgress(session, progress),
  )
  if (!saved || !selected.value) return
  if (!ready.value) return closeModal()
  progressNotice.value = reset ? 'تمت إعادة ضبط الحلقة.' : complete ? 'تم تسجيل اكتمال الحلقة.' : 'تم حفظ الملاحظات.'
  await openModal('details')
}

function openDeleteDay(day) {
  dayToDelete.value = day
  openModal('delete-day')
}

function canShareDay(day) {
  return Boolean(user.value && shareableDays.value.has(day.key))
}

function openShareDay(day) {
  if (!canShareDay(day)) return
  dayToShare.value = day
  messageZoneId.value = ''
  includeNotes.value = false
  includeStatus.value = false
  copyStatus.value = ''
  openModal('share-day')
}

async function copyWhatsAppMessage() {
  const field = messageField.value
  const message = whatsAppMessage.value
  if (!user.value || !field || !message) return

  let status = 'تم نسخ الرسالة.'
  try {
    await navigator.clipboard.writeText(message)
  } catch {
    if (messageField.value !== field || message !== whatsAppMessage.value) return
    field.focus()
    field.select()
    status = 'الرسالة محدّدة. انسخها من قائمة النسخ.'
  }
  if (messageField.value === field && message === whatsAppMessage.value) copyStatus.value = status
}

function closeModal() {
  if (!saving.value) dialog.value?.close()
}

function resetModal() {
  if (dialog.value?.open) return
  if (modal.value === 'share-day') dayToShare.value = null
  progressNotes.value = ''
  if (modal.value === 'sign-in') password.value = ''
  if (modal.value === 'teachers') teacherEditor.value = null
  modal.value = null
}

function showSessionDate(date) {
  firstDay.value = weekStart(new Date(`${date}T12:00:00`))
  chosenDay.value = date
}

async function saveSession() {
  const entry = draft.value
  const editing = selectedId.value !== null
  const link = (entry.link || '').trim()
  const teacherId = cloudConfigured && !entry.teacherPending ? entry.teacherId : null
  const teacherName = draftTeacher.value?.name ?? entry.teacher
  const session = {
    id: entry.id,
    date: entry.date, ...draftTiming.value,
    title: entry.title.trim(), teacher: entry.teacherPending ? '' : (teacherName || '').trim(), teacherId,
    coordinator: (entry.coordinator || '').trim(),
    room: entry.room || '', link: roomUrl(link),
    color: normalizeSessionColor(entry.color),
  }

  if (!session.title) formError.value = 'أدخل اسم الحلقة.'
  else if (!entry.teacherPending && !session.teacher) formError.value = cloudConfigured
    ? 'اختر معلّمًا من القائمة أو فعّل خيار «المعلّم غير محدّد».'
    : 'أدخل اسم المعلّم أو اختر «المعلّم غير محدّد».'
  else if (!draftTiming.value) formError.value = 'اختر وقتًا صالحًا بتوقيت المتصفح ومدة أكبر من صفر وأقل من 48 ساعة.'
  else if (session.room && !roomOptions.value.includes(session.room)) formError.value = 'اختر غرفة من القائمة.'
  else if (!link) formError.value = 'أدخل رابط الغرفة.'
  else if (!session.link) formError.value = 'أدخل رابطًا صالحًا يبدأ بـ https:// أو http://.'
  else {
    const saved = await applyChange(
      state => ({
        ...state, sessions: editing
          ? state.sessions.map(item => item.id === session.id ? { ...item, ...session, demo: false } : item)
          : [...state.sessions, session]
      }),
      state => writeSession(session, state.roomIds.get(session.room) ?? null, { updating: editing }),
    )
    if (!saved) return
    showSessionDate(session.date)
    closeModal()
  }
}

function makeRepeatOption(date, label) {
  const key = dateKey(date)
  const copy = copySessionToDate(selected.value, key)
  return { label, date, key, copy, exists: repeatDatesUsed.value.has(key) }
}

function chooseRepeatWeek(offset) {
  if (repeatWeekOffset.value === offset) return
  repeatWeekOffset.value = offset
  repeatSelection.value = []
}

function toggleAllRepeatDays() {
  repeatSelection.value = allRepeatDaysSelected.value ? [] : availableRepeatDays.value.map(day => day.copy.date)
}

async function repeatSessions(requestedCopies) {
  const copies = requestedCopies.filter(copy => roomUrl(copy.link) && !repeatDatesUsed.value.has(copy.date))
  await saveCopies(copies)
}

const sourceSessions = computed(() => sessions.value.filter(session =>
  session.date >= dates.value[0].key && session.date <= dates.value[6].key))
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
  }), () => replaceWeek(dateKey(firstDay.value), target, [...replaced]))
  if (!saved) {
    if (cloudConfigured) await refresh()
    return
  }
  showSessionDate(target)
  closeModal()
}

async function saveCopies(copies) {
  if (!copies.length || busy.value || !ready.value || !canEdit.value) return

  const saved = await applyChange(
    state => ({ ...state, sessions: [...state.sessions, ...copies] }),
    state => writeSessionCopies(copies, state.roomIds),
  )
  if (!saved) return
  showSessionDate(copies[0].date)
  closeModal()
}

async function removeDaySessions() {
  if (!deleteDayCount.value) return
  const date = dayToDelete.value.key
  const saved = await applyChange(
    state => ({ ...state, sessions: state.sessions.filter(session => session.date !== date) }),
    () => deleteSessionsOnDate(date),
  )
  if (saved) closeModal()
}

async function removeSessions() {
  const examples = modal.value === 'examples'
  const id = selectedId.value
  const saved = await applyChange(
    state => ({ ...state, sessions: state.sessions.filter(session => examples ? !session.demo : session.id !== id) }),
    () => examples ? deleteExamples() : deleteSession(id),
  )
  if (saved) closeModal()
}

function addRoom(name) {
  return applyChange(state => ({ ...state, rooms: [...state.rooms, name] }), () => createRoom(name))
}

async function replaceRoom(previousName, nextName = '') {
  const followsRoom = roomFilter.value === previousName
  const saved = await applyChange(
    state => ({
      rooms: nextName
        ? state.rooms.map(room => room === previousName ? nextName : room)
        : state.rooms.filter(room => room !== previousName),
      sessions: state.sessions.map(session => session.room === previousName ? { ...session, room: nextName } : session),
    }),
    state => changeRoom(state.roomIds.get(previousName), nextName),
  )
  if (saved && followsRoom) roomFilter.value = nextName || null
  return saved
}

async function confirmImport() {
  if (await importLocal()) closeModal()
}

function blockStyle(block) {
  return {
    '--block-top': `${block.top + 2}px`,
    '--block-height': `${block.height - 4}px`,
    '--block-start': `${block.lane * 100 / block.columns}%`,
    '--block-width': `${100 / block.columns}%`,
  }
}
</script>

<template>
  <header class="site-header">
    <div class="header-inner">
      <div class="brand">
        <img :src="itqanLogo" class="brand-mark" alt="" width="56" height="56" />
        <div class="brand-text">
          <span class="brand-name">أكاديمية إتقان</span>
          <span class="brand-caption">حلقات الرجال</span>
        </div>
      </div>
      <nav v-if="ready && canEdit" class="management-nav" aria-label="إدارة الأكاديمية">
        <button v-if="canManageTeachers" type="button" aria-haspopup="dialog" @click="openModal('teachers')">
          <UsersRound :size="18" aria-hidden="true" /> إدارة المعلّمين
        </button>
        <button type="button" aria-haspopup="dialog" @click="openModal('rooms')">
          <DoorOpen :size="18" aria-hidden="true" /> إدارة الغرف
        </button>
        <button v-if="canManageTeachers" type="button" aria-haspopup="dialog" @click="openModal('settings')">
          <Settings :size="18" aria-hidden="true" /> الإعدادات
        </button>
      </nav>
      <div class="header-tools">
        <div class="header-date">
          <CalendarDays :size="16" aria-hidden="true" /> <time :datetime="todayKey">{{ longDate(today, dateCalendar)
          }}</time>
        </div>
        <button v-if="cloudConfigured && ready" type="button" class="icon-button refresh-schedule" :disabled="busy"
          aria-label="تحديث الجدول" title="تحديث الجدول" @click="refresh">
          <RefreshCw :size="17" aria-hidden="true" />
        </button>
        <div v-if="cloudConfigured && !configurationError" class="account-actions">
          <span v-if="user && ready && !canEdit" class="viewer-status">عرض فقط</span>
          <button v-if="user" type="button" class="button account-button" :disabled="saving || authBusy"
            @click="signOut">
            <UserRound :size="17" /> تسجيل الخروج
          </button>
          <button v-else type="button" class="button account-button" @click="openModal('sign-in')">
            <UserRound :size="17" /> تسجيل الدخول
          </button>
        </div>
      </div>
    </div>
  </header>

  <main v-if="cloudConfigured && !ready" class="workspace">
    <section class="account-panel" aria-labelledby="account-title">
      <h1 id="account-title">الجدول المشترك</h1>
      <p v-if="configurationError" class="form-error" role="alert">أكمل إعداد عنوان المشروع والمفتاح القابل للنشر في
        Supabase.</p>
      <p v-else-if="!loadError" role="status">جارٍ تحميل الجدول…</p>
      <template v-else>
        <p class="form-error" role="alert">{{ loadError }}</p>
        <p v-if="authError" class="form-error" role="alert">{{ authError }}</p>
        <div class="dialog-actions">
          <button type="button" class="button primary" :disabled="busy" @click="refresh">إعادة المحاولة</button>
        </div>
      </template>
    </section>
  </main>

  <main v-else class="workspace">
    <div class="page-heading">
      <div class="hero-art" aria-hidden="true">
        <img :src="quranStudyHero" alt="" fetchpriority="high" />
      </div>
      <div class="hero-copy">
        <h1>جدول حلقات القرآن</h1>
        <p aria-live="polite">{{ summary }} · المواعيد بتوقيت المتصفح ({{ browserZoneLabel }})</p>
        <div v-if="canEdit" class="heading-actions">
          <button class="button primary" type="button" :disabled="busy" @click="openForm()">
            <Plus :size="20" /> إضافة حلقة
          </button>
          <button v-if="canImport" type="button" class="button secondary" :disabled="busy"
            @click="openModal('import')">استيراد الجدول المحلي</button>
        </div>
      </div>
    </div>

    <p v-if="storageError" class="storage-error" role="status">تعذّر حفظ التغييرات في هذا المتصفح.</p>
    <p v-if="loadError || (user && authError)" class="storage-error" role="alert">{{ loadError || authError }}</p>

    <section class="calendar-panel" aria-label="جدول حلقات القرآن">
      <div class="toolbar">
        <div class="toolbar-week">
          <div class="toolbar-date">
            <div class="week-period" aria-live="polite">
              <h2>{{ dateRanges[0] }}</h2>
              <p class="date-secondary">{{ dateRanges[1] }}</p>
            </div>
            <div class="view-switch calendar-switch" role="group" aria-label="التقويم">
              <button type="button" aria-label="ميلادي" :aria-pressed="dateCalendar === 'gregory'"
                @click="dateCalendar = 'gregory'">م</button>
              <button type="button" aria-label="هجري" :aria-pressed="dateCalendar === hijriCalendar"
                @click="dateCalendar = hijriCalendar">ه</button>
            </div>
          </div>
          <div class="week-navigation" role="group" aria-label="التنقل بين الأسابيع">
            <button type="button" class="week-step" aria-label="الأسبوع السابق" title="الأسبوع السابق"
              @click="firstDay = addDays(firstDay, -7)">
              <ChevronRight :size="18" aria-hidden="true" /> <span>الأسبوع السابق</span>
            </button>
            <button type="button" class="today-button" @click="goToToday">الأسبوع الحالي</button>
            <button type="button" class="week-step" aria-label="الأسبوع التالي" title="الأسبوع التالي"
              @click="firstDay = addDays(firstDay, 7)">
              <span>الأسبوع التالي</span> <ChevronLeft :size="18" aria-hidden="true" />
            </button>
          </div>
          <button type="button" class="button primary"
            :disabled="busy || !ready || !sourceSessions.length || (!canEdit && !!user)"
            :title="canEdit ? 'نسخ حلقات الأسبوع إلى أسبوع آخر' : user ? 'يتطلب نسخ الحلقات صلاحية التعديل' : 'سجّل الدخول لنسخ الحلقات'"
            @click="openModal(canEdit ? 'copy-week' : 'sign-in')">
            <Copy :size="17" aria-hidden="true" /> نسخ حلقات الأسبوع
          </button>
        </div>
        <div class="toolbar-controls">
          <div class="staff-search" role="search" aria-label="البحث في حلقات الأسبوع">
            <Search :size="17" class="staff-search-icon" aria-hidden="true" />
            <input ref="staffSearchField" v-model="staffSearch" type="search" autocomplete="off"
              aria-label="البحث باسم المعلّم أو المشرف" placeholder="ابحث باسم المعلّم أو المشرف" />
            <button v-if="staffSearch" type="button" class="staff-search-clear" aria-label="مسح البحث"
              @click="clearStaffSearch">
              <X :size="16" aria-hidden="true" />
            </button>
          </div>
          <span class="select-field room-filter" :class="{ 'is-filtered': roomFilter !== null }">
            <DoorOpen :size="17" class="room-filter-icon" aria-hidden="true" />
            <select v-model="roomFilter" aria-label="تصفية حسب الغرفة">
              <option :value="null">كل الغرف</option>
              <option v-for="room in roomOptions" :key="room" :value="room">{{ room }}</option>
              <option value="">بدون غرفة</option>
            </select>
            <ChevronDown :size="16" aria-hidden="true" />
          </span>
          <div class="view-switch" role="group" aria-label="طريقة العرض">
            <button type="button" :aria-pressed="view === 'week'" @click="view = 'week'">
              <Columns3 :size="16" aria-hidden="true" /> أسبوع
            </button>
            <button type="button" :aria-pressed="view === 'list'" @click="view = 'list'">
              <List :size="17" aria-hidden="true" /> قائمة
            </button>
          </div>
        </div>
      </div>

      <div v-if="hasFilters && !visibleSessions.length && (staffQuery || view !== 'week' || !canEdit)" class="empty-state">
        <BookOpen :size="29" aria-hidden="true" />
        <p>لا توجد حلقات مطابقة في هذا الأسبوع.</p>
        <button v-if="staffQuery" type="button" class="button secondary" @click="clearStaffSearch">مسح البحث</button>
        <button v-else type="button" class="button secondary" @click="roomFilter = null">عرض كل الغرف</button>
      </div>
      <template v-else-if="view === 'week'">
        <div v-if="isNarrow" class="day-picker" role="group" aria-label="أيام الأسبوع">
          <button v-for="day in days" :key="day.key" type="button" :class="{ 'has-sessions': day.entries.length }"
            :disabled="Boolean(staffQuery) && !day.entries.length"
            :aria-pressed="day.key === activeDate.key" :aria-current="day.key === todayKey ? 'date' : undefined"
            :aria-label="`${day.label}${day.entries.length ? `، عدد الحلقات ${day.entries.length}` : ''}`"
            @click="chosenDay = day.key">
            <span>{{ day.name }}</span>
            <strong>{{ day.number }}</strong>
          </button>
        </div>
        <div
          v-if="isNarrow && ((canEdit && daySessionCounts.get(activeDate.key)) || canShareDay(activeDate))"
          class="day-actions">
          <button v-if="canEdit" type="button" class="button danger" :disabled="busy"
            :aria-label="`حذف حلقات ${activeDate.label}`" @click="openDeleteDay(activeDate)">
            <Trash2 :size="15" /> حذف حلقات هذا اليوم
          </button>
          <button v-if="canShareDay(activeDate)" type="button" class="button secondary share-day-button"
            @click="openShareDay(activeDate)">
            <MessageCircle :size="16" /> رسالة واتساب
          </button>
        </div>
        <div v-if="isNarrow && !canEdit && !calendarDays[0].entries.length" class="empty-state">
          <BookOpen :size="29" aria-hidden="true" />
          <p>{{ roomFilter === null ? 'لا توجد حلقات في هذا اليوم.' : 'لا توجد حلقات مطابقة في هذا اليوم.' }}</p>
        </div>
        <div v-else class="week-grid" :class="{ 'single-day': isNarrow }"
          :style="{ '--hour-height': `${hourHeight}px`, '--timeline-height': `${timelineHeight}px` }">
          <div class="time-axis" aria-hidden="true">
            <div class="axis-heading">الوقت</div>
            <div v-for="hour in hours" :key="hour" class="axis-hour"><bdi dir="ltr">{{ formatTime(`${hour}:00`) }}</bdi>
            </div>
          </div>
          <section v-for="day in calendarDays" :key="day.key" class="day-column"
            :class="{ 'is-today': day.key === todayKey, weekend: day.date.getDay() >= 5 }" :aria-label="day.label">
            <h3 class="day-heading" :aria-current="day.key === todayKey ? 'date' : undefined">
              <span class="day-name">{{ day.name }}</span>
              <span class="day-number">{{ day.number }}</span>
            </h3>
            <button v-if="!isNarrow && canShareDay(day)" type="button" class="day-share"
              :aria-label="`رسالة واتساب ليوم ${day.label}`" title="رسالة واتساب" @click="openShareDay(day)">
              <MessageCircle :size="16" />
            </button>
            <button v-if="!isNarrow && canEdit && daySessionCounts.get(day.key)" type="button" class="day-delete"
              :disabled="busy" :aria-label="`حذف حلقات ${day.label}`" title="حذف جميع حلقات هذا اليوم"
              @click="openDeleteDay(day)">
              <Trash2 :size="15" />
            </button>
            <div class="day-timeline">
              <template v-if="canEdit">
                <button v-for="hour in hours" :key="hour" type="button" class="hour-slot" :disabled="busy"
                  :aria-label="`إضافة حلقة يوم ${day.label} الساعة ${formatTime(`${hour}:00`)}`" title="إضافة حلقة"
                  @click="openForm(null, { date: day.key, start: `${hour}:00` })">
                  <Plus :size="16" aria-hidden="true" />
                </button>
              </template>
              <div class="session-track">
                <div v-for="block in day.blocks" :key="block.session.id" class="session-block"
                  :data-color="normalizeSessionColor(block.session.color)"
                  :class="{ 'needs-link': !roomUrl(block.session.link), 'teacher-pending': !hasAssignedTeacher(block.session), compact: block.height < 37, short: block.height < 65 }"
                  :style="blockStyle(block)">
                  <button type="button" class="session-card"
                    :aria-label="`${block.session.title}${canEdit && block.session.completed ? '، مكتملة' : ''}، من ${formatTime(block.session.start)} إلى ${formatTime(block.session.end)} ${endDayLabel(block.session)} بتوقيت ${browserZoneLabel}${hasAssignedTeacher(block.session) ? '' : `، ${pendingTeacherLabel}`}`"
                    @click="openSessionModal(block.session)">
                    <strong class="session-title">
                      <CircleCheck v-if="canEdit && block.session.completed" class="completed-icon" :size="14" aria-hidden="true" />
                      <CircleAlert v-if="block.height < 52 && !hasAssignedTeacher(block.session)" :size="12"
                        class="teacher-status-icon" aria-hidden="true" />
                      <abbr v-if="sessionEndsNextDay(block.session)" :title="endDayLabel(block.session)" dir="ltr" aria-hidden="true">+{{ endDayOffset(block.session) }}</abbr>
                      {{ block.session.title }}
                    </strong>
                    <span v-if="block.height >= 37" class="card-row session-time" :title="`بتوقيت ${browserZoneLabel}`">
                      <Clock3 :size="13" />
                      <span class="time-range" dir="rtl"><bdi dir="ltr">{{ formatTime(block.session.start) }}</bdi> – <bdi
                          dir="ltr">{{ formatTime(block.session.end) }}</bdi></span>
                    </span>
                    <span v-if="block.height >= 52 && !hasAssignedTeacher(block.session)" class="card-row teacher-status">
                      <CircleAlert :size="14" aria-hidden="true" /><span :title="pendingTeacherLabel">{{ pendingTeacherLabel }}</span>
                    </span>
                    <span v-else-if="block.height >= 52" class="card-row">
                      <GraduationCap :size="14" /><span :title="`المعلّم: ${block.session.teacher}`">{{
                        block.session.teacher }}</span>
                    </span>
                    <span v-if="block.height >= 100 && block.session.coordinator" class="card-row">
                      <ShieldCheck :size="13" /><span :title="`المشرف: ${block.session.coordinator}`">{{
                        block.session.coordinator }}</span>
                    </span>
                    <span v-if="block.height >= 83 && !roomUrl(block.session.link)" class="card-row">
                      <Link2 :size="13" /> {{ canEdit ? 'رابط الغرفة مطلوب' : 'الرابط غير متاح' }}
                    </span>
                    <span v-else-if="block.height >= 83 && block.session.room" class="card-row">
                      <DoorOpen :size="13" /><span>{{ block.session.room }}</span>
                    </span>
                  </button>
                  <div v-if="canEdit || roomUrl(block.session.link)" class="card-actions">
                    <button v-if="canEdit" type="button" class="repeat-action"
                      :aria-label="`تكرار ${block.session.title}`" title="تكرار الحلقة"
                      @click="openSessionModal(block.session, 'repeat')">
                      <Repeat2 :size="15" />
                    </button>
                    <a v-if="roomUrl(block.session.link)" class="card-link" :href="roomUrl(block.session.link)"
                      target="_blank" rel="noopener noreferrer" :aria-label="`فتح رابط ${block.session.title}`"
                      title="فتح رابط الغرفة">
                      <ArrowUpRight :size="15" />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      </template>

      <div v-else class="agenda">
        <div v-if="!agendaDays.length" class="empty-state">
          <BookOpen :size="29" aria-hidden="true" />
          <p>لا توجد حلقات في هذا الأسبوع.</p>
          <button v-if="canEdit" type="button" class="button secondary" @click="openForm()">
            <Plus :size="17" /> إضافة حلقة
          </button>
        </div>
        <section v-for="day in agendaDays" :key="day.key" class="agenda-day">
          <div class="agenda-day-heading">
            <h3>{{ day.label }}</h3>
            <div v-if="canEdit || canShareDay(day)" class="agenda-day-actions">
              <button v-if="canEdit" type="button" class="button danger" :disabled="busy"
                :aria-label="`حذف حلقات ${day.label}`" @click="openDeleteDay(day)">
                <Trash2 :size="15" /> حذف حلقات هذا اليوم
              </button>
              <button v-if="canShareDay(day)" type="button" class="button secondary share-day-button" @click="openShareDay(day)">
                <MessageCircle :size="16" /> رسالة واتساب
              </button>
            </div>
          </div>
          <div v-for="session in day.entries" :key="session.id" class="agenda-row"
            :data-color="normalizeSessionColor(session.color)"
            :class="{ 'needs-link': !roomUrl(session.link), 'teacher-pending': !hasAssignedTeacher(session) }">
            <button type="button" class="agenda-card" @click="openSessionModal(session)">
              <span class="agenda-time">
                <Clock3 :size="16" /><span class="time-range" dir="rtl"><bdi dir="ltr">{{ formatTime(session.start)
                }}</bdi> – <bdi dir="ltr">{{ formatTime(session.end) }}</bdi></span>
                <small v-if="sessionEndsNextDay(session)">{{ endDayLabel(session) }}</small>
              </span>
              <strong>{{ session.title }}
                <span v-if="canEdit && session.completed" class="progress-badge completed">
                  <CircleCheck :size="14" aria-hidden="true" /> مكتملة
                </span>
              </strong>
              <span v-if="!hasAssignedTeacher(session)" class="agenda-detail teacher-status">
                <CircleAlert :size="17" aria-hidden="true" /> {{ pendingTeacherLabel }}
              </span>
              <span v-else class="agenda-detail">
                <GraduationCap :size="17" /> {{ session.teacher }}
              </span>
              <span v-if="session.coordinator" class="agenda-detail">
                <ShieldCheck :size="16" /> {{ session.coordinator }}
              </span>
              <span v-if="!roomUrl(session.link)" class="agenda-detail">
                <Link2 :size="16" /> {{ canEdit ? 'رابط الغرفة مطلوب' : 'الرابط غير متاح' }}
              </span>
              <span v-else-if="session.room" class="agenda-detail">
                <DoorOpen :size="16" /> {{ session.room }}
              </span>
            </button>
            <div v-if="canEdit || roomUrl(session.link)" class="agenda-actions">
              <button v-if="canEdit" type="button" class="repeat-action" :aria-label="`تكرار ${session.title}`"
                title="تكرار الحلقة" @click="openSessionModal(session, 'repeat')">
                <Repeat2 :size="17" />
              </button>
              <a v-if="roomUrl(session.link)" class="agenda-link" :href="roomUrl(session.link)" target="_blank"
                rel="noopener noreferrer" :aria-label="`فتح رابط ${session.title}`" title="فتح رابط الغرفة">
                <ArrowUpRight :size="17" />
              </a>
            </div>
          </div>
        </section>
      </div>
    </section>

    <div v-if="canEdit && hasExamples" class="calendar-footer">
      <button type="button" class="examples-button" @click="openModal('examples')">مسح الحلقات التجريبية</button>
    </div>
  </main>

  <dialog ref="dialog" class="session-dialog" :class="{ 'teacher-directory-dialog': modal === 'teachers' && !teacherEditor }"
    aria-labelledby="dialog-title" @click.self="closeModal"
    @cancel="saving && $event.preventDefault()" @close="resetModal">
    <div v-if="modal" class="dialog-content">
      <header class="dialog-header">
        <h2 id="dialog-title">{{ modalTitle }}</h2>
        <button type="button" class="icon-button" aria-label="إغلاق" :disabled="saving" @click="closeModal">
          <X :size="21" />
        </button>
      </header>
      <p v-if="modal !== 'sign-in' && (writeError || (!ready && loadError))" class="storage-error form-error"
        role="alert">{{ writeError || loadError }}</p>

      <form v-if="modal === 'sign-in'" class="account-form" @submit.prevent="logIn">
        <label>البريد الإلكتروني<input v-model="email" type="email" dir="ltr" autocomplete="username"
            required /></label>
        <label>كلمة المرور<input v-model="password" type="password" dir="ltr" autocomplete="current-password"
            required /></label>
        <p v-if="authError" class="form-error" role="alert">{{ authError }}</p>
        <button type="submit" class="button primary" :disabled="authBusy">{{ authBusy ? 'جارٍ تسجيل الدخول…' : 'تسجيل الدخول' }}</button>
      </form>

      <form v-else-if="modal === 'copy-week'" class="account-form" @submit.prevent="copySelectedWeek">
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

      <form v-else-if="modal === 'form'" class="session-form" @submit.prevent="saveSession" @input="formError = ''">
        <label class="full-field">اسم الحلقة<input ref="sessionTitle" v-model="draft.title" required maxlength="100"
            placeholder="مثال: مراجعة سورة الكهف" /></label>
        <div class="full-field date-time-fields">
          <label class="date-field">تاريخ البدء (ميلادي)<input v-model="draft.date" type="date" required />
            <time v-if="draft.date" class="date-secondary" :datetime="draft.date">{{
              longDate(new Date(`${draft.date}T12:00:00`), dateCalendar) }}</time>
          </label>
          <fieldset class="time-field">
            <legend>وقت البدء</legend>
            <div class="clock-inputs" dir="ltr">
              <input v-model="draft.start.hour" type="number" aria-label="ساعة البدء" min="1" max="12"
                required />
              <span aria-hidden="true">:</span>
              <input v-model="draft.start.minute" type="number" aria-label="دقائق البدء" min="0"
                max="59" required />
              <select v-model="draft.start.period" aria-label="فترة البدء">
                <option value="am">ص</option>
                <option value="pm">م</option>
              </select>
            </div>
          </fieldset>
          <fieldset class="time-field">
            <legend>مدة الحلقة</legend>
            <div class="duration-inputs">
              <label><input v-model="draft.durationHours" type="number" min="0" max="47" required /> ساعة</label>
              <label><input v-model="draft.durationMinutes" type="number" min="0" max="59" required /> دقيقة</label>
            </div>
          </fieldset>
          <output class="session-end-preview date-secondary">
            بتوقيت المتصفح ({{ browserZoneLabel }})
            <template v-if="draftTiming"> · الانتهاء {{ formatTime(draftTiming.end) }} {{ endDayLabel(draftTiming) }}</template>
          </output>
        </div>
        <div class="teacher-field">
          <label>المعلّم
            <span v-if="cloudConfigured" class="select-field">
              <select v-model="draft.teacherId" :disabled="draft.teacherPending">
                <option :value="null" :disabled="!draft.teacher || Boolean(selected?.teacherId)">
                  {{ draft.teacher && !selected?.teacherId ? `${draft.teacher} (الاسم الحالي)` : 'اختر معلّمًا' }}
                </option>
                <option v-if="selected?.teacherId && !teachers.some(teacher => teacher.id === selected.teacherId)" :value="selected.teacherId">
                  {{ selected.teacher }}
                </option>
                <option v-for="teacher in teachers" :key="teacher.id" :value="teacher.id">{{ teacher.name }}</option>
              </select>
              <ChevronDown :size="16" aria-hidden="true" />
            </span>
            <input v-else v-model="draft.teacher" :required="!draft.teacherPending" :disabled="draft.teacherPending"
              maxlength="100" placeholder="اسم المعلّم" />
          </label>
          <p v-if="cloudConfigured && teachersLoading" class="date-secondary" role="status">جارٍ تحميل المعلّمين…</p>
          <p v-else-if="cloudConfigured && teachersError" class="form-error" role="alert">{{ teachersError }}</p>
          <p v-else-if="cloudConfigured && !teachers.length" class="date-secondary">يمكن إضافة معلّم من «إدارة المعلّمين».</p>
          <p v-else-if="teacherPreview" class="date-secondary" role="status">{{ teacherPreview }}</p>
          <label class="teacher-pending-option">
            <input v-model="draft.teacherPending" type="checkbox" /> {{ pendingTeacherLabel }}
          </label>
        </div>
        <label>المشرف<input v-model="draft.coordinator" maxlength="100" placeholder="اسم المشرف (اختياري)" /></label>
        <label>الغرفة
          <span class="select-field">
            <select v-model="draft.room">
              <option value="">بدون غرفة</option>
              <option v-for="room in roomOptions" :key="room" :value="room">{{ room }}</option>
            </select>
            <ChevronDown :size="16" aria-hidden="true" />
          </span>
        </label>
        <label>لون البطاقة
          <span class="select-field color-field" :data-color="draft.color">
            <select v-model="draft.color">
              <option v-for="color in sessionColors" :key="color.value" :value="color.value">{{ color.label }}</option>
            </select>
            <span class="color-swatch" aria-hidden="true"></span>
            <ChevronDown :size="16" aria-hidden="true" />
          </span>
        </label>
        <label class="full-field">رابط الغرفة<input v-model="draft.link" type="url" dir="ltr" placeholder="https://"
            required /></label>
        <p v-if="formError" class="form-error full-field" role="alert">{{ formError }}</p>
        <div class="dialog-actions full-field">
          <button type="submit" class="button primary" :disabled="busy || !ready">{{ saving ? 'جارٍ الحفظ…' : 'حفظ الحلقة'}}</button>
          <button type="button" class="button secondary" :disabled="saving" @click="closeModal">إلغاء</button>
        </div>
      </form>

      <RoomManager v-else-if="modal === 'rooms'" :rooms="roomOptions" :assigned-rooms="assignedRooms"
        :busy="busy || !ready" :add-room="addRoom" :rename-room="replaceRoom" :delete-room="replaceRoom" />

      <TeacherManager v-else-if="modal === 'teachers' && canManageTeachers" v-model:editor="teacherEditor" v-model:saving="saving"
        :teachers="teachers" :time-zones="timeZones"
        :loading="teachersLoading" :load-error="teachersError" :reload="refreshAfterTeacherChange" />

      <template v-else-if="modal === 'settings' && canManageTeachers">
        <div class="view-switch settings-switch" role="group" aria-label="أقسام الإعدادات">
          <button type="button" :aria-pressed="settingsSection === 'reminders'" :disabled="saving"
            @click="settingsSection = 'reminders'">
            <BellRing :size="17" aria-hidden="true" /> التنبيهات
          </button>
          <button type="button" :aria-pressed="settingsSection === 'zones'" :disabled="saving"
            @click="settingsSection = 'zones'">
            <Globe2 :size="17" aria-hidden="true" /> المناطق الزمنية
          </button>
        </div>
        <ReminderSettings v-show="settingsSection === 'reminders'" v-model:saving="saving" @close="closeModal" />
        <TimeZoneSettings v-show="settingsSection === 'zones'" v-model:saving="saving"
          :time-zones="timeZones" :usage="zoneUsage" :usage-error="teachersError"
          :reload="refresh" :busy="busy || teachersLoading" @reload-usage="refreshTeachers" />
      </template>

      <template v-else-if="modal === 'import'">
        <p class="confirm-copy">استيراد الغرف والحلقات المحفوظة في هذا المتصفح إلى الجدول المشترك؟</p>
        <div class="dialog-actions">
          <button type="button" class="button primary" :disabled="busy || !canImport"
            @click="confirmImport">استيراد</button>
          <button type="button" class="button secondary" :disabled="saving" @click="closeModal">إلغاء</button>
        </div>
      </template>

      <template v-else-if="modal === 'details' && selected">
        <dl class="session-details">
          <div>
            <dt>
              <CalendarDays :size="17" /> تاريخ البدء
            </dt>
            <dd class="date-pair">
              <time :datetime="selected.date">{{ longDate(selectedDate, dateCalendar) }}</time>
              <time class="date-secondary" :datetime="selected.date">{{ longDate(selectedDate, alternateCalendar)
              }}</time>
            </dd>
          </div>
          <div>
            <dt>
              <Clock3 :size="17" /> الوقت
            </dt>
            <dd>
              <span class="time-range" dir="rtl"><bdi dir="ltr">{{ formatTime(selected.start) }}</bdi> – <bdi
                  dir="ltr">{{ formatTime(selected.end) }}</bdi></span>
              <span class="date-secondary">بتوقيت المتصفح ({{ browserZoneLabel }})</span>
              <span v-if="sessionEndsNextDay(selected)" class="date-secondary">ينتهي {{ endDayLabel(selected) }}</span>
            </dd>
          </div>
          <div>
            <dt>
              <GraduationCap :size="18" /> المعلّم
            </dt>
            <dd v-if="!hasAssignedTeacher(selected)" class="teacher-status">{{ pendingTeacherLabel }}</dd>
            <dd v-else>{{ selected.teacher }}</dd>
          </div>
          <div v-if="selected.coordinator">
            <dt>
              <ShieldCheck :size="17" /> المشرف
            </dt>
            <dd>{{ selected.coordinator }}</dd>
          </div>
          <div v-if="selected.room">
            <dt>
              <DoorOpen :size="17" /> اسم الغرفة
            </dt>
            <dd>{{ selected.room }}</dd>
          </div>
          <div>
            <dt>
              <Link2 :size="17" /> رابط الغرفة
            </dt>
            <dd v-if="roomUrl(selected.link)"><a :href="roomUrl(selected.link)" target="_blank"
                rel="noopener noreferrer">فتح الرابط
                <ArrowUpRight :size="16" />
              </a></dd>
            <dd v-else class="form-error">{{ canEdit ? 'أضف الرابط من تعديل الحلقة.' : 'الرابط غير متاح.' }}</dd>
          </div>
        </dl>
        <section v-if="canEdit" class="session-progress" aria-label="متابعة الحلقة">
          <div class="progress-heading">
            <strong>حالة الحلقة</strong>
            <span class="progress-badge" :class="{ completed: selected.completed }">
              <CircleCheck v-if="selected.completed" :size="16" aria-hidden="true" />
              {{ selected.completed ? 'مكتملة' : 'غير مكتملة' }}
            </span>
          </div>
          <p v-if="selected.notes" class="progress-notes">{{ selected.notes }}</p>
          <div class="progress-actions">
            <button v-if="!selected.completed" type="button" class="button primary" :disabled="busy || !ready"
              @click="openProgress('complete')">
              <CircleCheck :size="17" /> إتمام الحلقة
            </button>
            <button type="button" class="button secondary" :disabled="busy || !ready" @click="openProgress('notes')">
              <NotebookPen :size="17" /> {{ selected.notes ? 'تعديل الملاحظات' : 'إضافة ملاحظات' }}
            </button>
            <button v-if="selected.completed || selected.notes" type="button" class="button reset-progress"
              :disabled="busy || !ready" @click="openProgress('reset-progress')">
              <RotateCcw :size="16" /> إعادة ضبط
            </button>
          </div>
          <p v-if="progressNotice" role="status" class="progress-notice">{{ progressNotice }}</p>
        </section>
        <div v-if="canEdit" class="dialog-actions">
          <button type="button" class="button secondary" @click="openForm(selected)">
            <Pencil :size="16" /> تعديل الحلقة
          </button>
          <button type="button" class="button secondary" @click="openModal('repeat')">
            <Repeat2 :size="16" /> تكرار
          </button>
          <button type="button" class="button danger" @click="openModal('delete')">
            <Trash2 :size="16" /> حذف
          </button>
        </div>
      </template>

      <template v-else-if="(modal === 'complete' || modal === 'notes') && selected && canEdit">
        <form class="progress-form" @submit.prevent="saveProgress">
          <div class="progress-context">
            <strong>{{ selected.title }}</strong>
            <p>{{ longDate(selectedDate, dateCalendar) }} · {{ formatTime(selected.start) }}</p>
          </div>
          <label for="session-notes">ملاحظات الحلقة <span v-if="modal === 'complete'">(اختياري)</span></label>
          <textarea id="session-notes" ref="notesField" v-model="progressNotes" :disabled="saving" rows="4"
            aria-describedby="notes-hint" placeholder="مثال: تمت مراجعة سورة الكهف حتى الآية ٢٠"></textarea>
          <p id="notes-hint" class="date-secondary">تظهر الملاحظات لمحرّري الجدول وتُرفق تلقائيًا بتنبيهات تيليجرام لمعلّم الحلقة. مشاركتها في واتساب اختيارية.</p>
          <p v-if="selected.notes && !progressNotes.trim()" class="form-error" role="alert">
            سيؤدي الحفظ إلى مسح الملاحظات السابقة.
          </p>
          <div class="dialog-actions">
            <button type="submit" class="button primary"
              :disabled="busy || !ready || (modal === 'notes' && progressNotes.trim() === (selected.notes || ''))">
              <CircleCheck v-if="modal === 'complete'" :size="17" />
              {{ saving ? 'جارٍ الحفظ…' : modal === 'complete' ? 'تأكيد الإتمام' : 'حفظ الملاحظات' }}
            </button>
            <button type="button" class="button secondary" :disabled="saving" @click="openModal('details')">إلغاء</button>
          </div>
        </form>
      </template>

      <template v-else-if="modal === 'reset-progress' && selected && canEdit">
        <div class="progress-context">
          <strong>{{ selected.title }}</strong>
          <p>{{ longDate(selectedDate, dateCalendar) }} · {{ formatTime(selected.start) }}</p>
        </div>
        <div class="progress-warning" role="alert">
          <CircleAlert :size="20" aria-hidden="true" />
          <p>
            {{ selected.completed ? 'ستعود الحلقة إلى حالة «غير مكتملة».' : '' }}
            {{ selected.notes ? 'ستُحذف ملاحظات هذه الحلقة نهائيًا.' : '' }}
            لن يتغيّر موعدها أو أي تكرار آخر لها.
          </p>
        </div>
        <div class="dialog-actions">
          <button type="button" class="button danger" :disabled="busy || !ready" @click="saveProgress">تأكيد إعادة الضبط</button>
          <button type="button" class="button secondary" :disabled="saving" @click="openModal('details')">إلغاء</button>
        </div>
      </template>

      <template v-else-if="modal === 'repeat' && selected">
        <p class="confirm-copy">{{ selected.title }}</p>
        <template v-if="roomUrl(selected.link)">
          <div class="repeat-options">
            <button v-for="option in repeatOptions" :key="option.key" type="button" class="button secondary"
              :disabled="busy || !ready || option.exists || !option.copy" @click="repeatSessions([option.copy])">
              <span>{{ option.label }}</span>
              <time :datetime="option.key">{{ longDate(option.date, dateCalendar) }}</time>
              <span v-if="option.exists" class="date-secondary">مكرّرة بالفعل</span>
              <span v-else-if="!option.copy" class="date-secondary">التوقيت غير متاح بسبب تغيير الساعة</span>
            </button>
          </div>
          <section class="repeat-week" aria-labelledby="repeat-week-title">
            <h3 id="repeat-week-title">اختيار أيام التكرار</h3>
            <div class="repeat-week-controls">
              <div class="view-switch" role="group" aria-label="أسبوع التكرار">
                <button type="button" :aria-pressed="repeatWeekOffset === 0" :disabled="busy"
                  @click="chooseRepeatWeek(0)">أسبوع الحلقة</button>
                <button type="button" :aria-pressed="repeatWeekOffset === 7" :disabled="busy"
                  @click="chooseRepeatWeek(7)">الأسبوع الذي يليه</button>
              </div>
              <button type="button" class="button secondary" :disabled="busy || !availableRepeatDays.length"
                @click="toggleAllRepeatDays">
                {{ allRepeatDaysSelected ? 'إلغاء تحديد الكل' : 'تحديد كل الأيام' }}
              </button>
            </div>
            <p class="date-secondary" aria-live="polite">{{ weekLabel(repeatWeekStart, addDays(repeatWeekStart, 6),
              dateCalendar) }}</p>
            <div class="repeat-week-days" role="group" aria-label="أيام التكرار">
              <label v-for="day in repeatWeekDays" :key="day.key" class="repeat-week-day"
                :class="{ unavailable: day.exists || !day.copy }">
                <span>{{ day.label }}</span>
                <time :datetime="day.key">{{ dayOfMonth(day.date, dateCalendar) }}</time>
                <input v-model="repeatSelection" type="checkbox" :value="day.key" :disabled="busy || day.exists || !day.copy"
                  :aria-label="`${longDate(day.date, dateCalendar)}${day.exists ? '، الحلقة مجدولة' : ''}`" />
              </label>
            </div>
            <button type="button" class="button primary" :disabled="busy || !ready || !selectedCopies.length"
              @click="repeatSessions(selectedCopies)">
              <Repeat2 :size="16" /> تكرار في الأيام المحددة
            </button>
          </section>
        </template>
        <template v-else>
          <p class="form-error">أضف رابط الغرفة قبل تكرار الحلقة.</p>
          <div class="dialog-actions">
            <button type="button" class="button secondary" @click="openForm(selected)">
              <Pencil :size="16" /> تعديل الحلقة
            </button>
          </div>
        </template>
      </template>

      <template v-else-if="modal === 'share-day' && dayToShare">
        <p class="share-date">{{ longDate(dayToShare.date, dateCalendar) }}</p>
        <div v-if="timeZones.length" class="room-form message-zone">
          <label>بأي توقيت تظهر المواعيد للناس في الرسالة؟
            <select v-model="messageZoneId" required>
              <option disabled value="">اختر توقيت الرسالة</option>
              <option v-for="zone in timeZones" :key="zone.id" :value="zone.id">{{ zoneOption(zone, dayToShare.date) }}</option>
            </select>
          </label>
        </div>
        <fieldset v-if="canEdit && timeZones.length" class="share-options">
          <legend>ماذا تريد أن يظهر في الرسالة؟</legend>
          <label><input v-model="includeStatus" type="checkbox" name="include-status" /> حالة الحلقة</label>
          <label><input v-model="includeNotes" type="checkbox" name="include-notes" /> الملاحظات</label>
        </fieldset>
        <template v-if="whatsAppMessage">
          <textarea ref="messageField" class="share-message" aria-label="نص رسالة واتساب" :value="whatsAppMessage"
            rows="14" readonly></textarea>
          <div v-if="user" class="dialog-actions">
            <button type="button" class="button primary" @click="copyWhatsAppMessage">
              <Copy :size="17" /> نسخ الرسالة
            </button>
          </div>
          <p v-if="user && copyStatus" class="share-copy-status" role="status">{{ copyStatus }}</p>
        </template>
        <p v-else-if="!timeZones.length">لا توجد مناطق زمنية متاحة. يمكن للمسؤول إضافتها من الإعدادات.</p>
        <p v-else-if="messageZone">لا توجد حلقات لها معلّمون محدّدون للمشاركة في هذا اليوم.</p>
        <p v-else class="date-secondary">ستظهر حلقات اليوم المحدد بتاريخها ووقتها في المنطقة التي تختارها.</p>
      </template>

      <template v-else-if="modal === 'delete-day' && dayToDelete">
        <p>حذف جميع الحلقات يوم <time :datetime="dayToDelete.key">{{ longDate(dayToDelete.date, dateCalendar) }}</time>؟
        </p>
        <p class="date-secondary">إجمالي الحلقات في جميع الغرف ({{ deleteDayCount }})</p>
        <div class="dialog-actions">
          <button type="button" class="button danger" :disabled="busy || !ready || !deleteDayCount"
            @click="removeDaySessions">
            <Trash2 :size="16" /> حذف جميع الحلقات
          </button>
          <button type="button" class="button secondary" :disabled="saving" @click="closeModal">إلغاء</button>
        </div>
      </template>

      <template v-else>
        <p class="confirm-copy">{{ modal === 'examples' ? 'هل تريدين مسح جميع الحلقات التجريبية من الجدول؟' : `هل تريدين
          حذف حلقة «${selected?.title}» من الجدول؟` }}</p>
        <div class="dialog-actions">
          <button type="button" class="button primary" :disabled="busy || !ready" @click="removeSessions">{{ modal ===
            'examples' ? 'مسح الحلقات التجريبية' : 'حذف الحلقة' }}</button>
          <button type="button" class="button secondary" :disabled="saving"
            @click="modal === 'examples' ? closeModal() : openModal('details')">إلغاء</button>
        </div>
      </template>
    </div>
  </dialog>
</template>
