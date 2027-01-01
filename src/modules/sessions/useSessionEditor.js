import { computed, ref } from 'vue'
import {
  formatTime, hasAssignedTeacher, longDate, normalizeSessionColor, roomUrl, sessionDuration,
  timingFromInput, toClockTime, toStoredTime,
} from '../../shared/calendar.js'
import { zonedTime } from '../../shared/timeZones.js'
import { writeSession } from './api.ts'

export function useSessionEditor({ teachers, timeZones, cloudConfigured, roomOptions, roomFilter, applyChange }) {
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

  function startDraft(session, date, start) {
    const duration = session ? sessionDuration(session) : 60
    draft.value = {
      title: '', date,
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
  }

  async function saveSession(editing) {
    const entry = draft.value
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
        (client, state) => writeSession(client, session, state.roomIds.get(session.room) ?? null, { updating: editing }),
      )
      if (saved) return session.date
    }
  }

  return { draft, draftTiming, teacherPreview, formError, startDraft, saveSession }
}
