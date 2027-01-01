import type { Ref } from 'vue'
import type { Session, SessionInput, Teacher, TimeZone } from '#shared/types/schedule.ts'
import type { ApplyChange } from '../../schedule/types.ts'
import { computed, ref } from 'vue'
import {
  formatTime, hasAssignedTeacher, longDate, normalizeSessionColor, roomUrl, sessionDuration,
  timingFromInput, toClockTime, toStoredTime,
} from '#shared/utils/calendar.js'
import { zonedTime } from '#shared/utils/timeZones.js'
import { writeSession } from '../services/api.ts'

type EditorOptions = {
  teachers: Readonly<Ref<Teacher[]>>
  timeZones: Readonly<Ref<TimeZone[]>>
  cloudConfigured: boolean
  roomOptions: Readonly<Ref<string[]>>
  roomFilter: Ref<string | null>
  applyChange: ApplyChange
}

type Draft = Omit<SessionInput, 'startsAt' | 'endsAt'> & {
  date: string
  startsAt?: string
  start: { hour: number | '', minute: string | number, period: string }
  teacherPending: boolean
  durationHours: number | ''
  durationMinutes: number | ''
}

export function useSessionEditor({
  teachers, timeZones, cloudConfigured, roomOptions, roomFilter, applyChange,
}: EditorOptions) {
  const draft = ref<Draft>()
  const draftTeacher = computed(() => teachers.value.find(teacher => teacher.id === draft.value?.teacherId))
  const draftTiming = computed(() => {
    if (!draft.value) return null
    const { date, start, durationHours, durationMinutes, startsAt } = draft.value
    if (!start || start.hour === '' || start.minute === '') return null
    if (durationHours === '' || durationMinutes === '') return null
    if (!Number.isInteger(durationHours) || durationHours < 0 || !Number.isInteger(durationMinutes) || durationMinutes < 0 || durationMinutes > 59) return null

    return timingFromInput(date, toStoredTime(start), durationHours * 60 + durationMinutes, startsAt)
  })
  const teacherPreview = computed(() => {
    const teacher = draftTeacher.value
    if (!draft.value || draft.value.teacherPending || !draftTiming.value || !teacher) return ''
    const zone = timeZones.value.find(zone => zone.id === teacher.time_zone)
    if (!zone) return ''
    const local = zonedTime(draftTiming.value.startsAt, zone)
    const day = longDate(new Date(`${local.date}T12:00:00`))
    return `موعد المعلّم بتوقيت ${zone.label} يوم ${day}، ${formatTime(local.time)}`
  })
  const formError = ref('')

  function startDraft(session: Session | null | undefined, date = session?.date ?? '', start = '09:00') {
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

  async function saveSession(editing: boolean) {
    const entry = draft.value
    if (!entry) return
    const link = (entry.link || '').trim()
    const teacherId = cloudConfigured && !entry.teacherPending ? entry.teacherId : null
    const teacherName = draftTeacher.value?.name ?? entry.teacher
    const session = {
      id: entry.id,
      date: entry.date,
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
      const timed: Session & SessionInput = { ...session, ...draftTiming.value }
      const saved = await applyChange(
        state => ({
          ...state, sessions: editing
            ? state.sessions.map(item => item.id === session.id ? { ...item, ...timed, demo: false } : item)
            : [...state.sessions, timed]
        }),
        (client, state) => writeSession(client, timed, state.roomIds.get(session.room) ?? null, { updating: editing }),
      )
      if (saved) return session.date
    }
  }

  return { draft, draftTiming, teacherPreview, formError, startDraft, saveSession }
}
