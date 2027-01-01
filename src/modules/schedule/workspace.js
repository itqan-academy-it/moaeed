import { computed, inject, provide, ref } from 'vue'
import { weekStart } from '../../shared/calendar.js'
import { browserTimeZone } from '../../shared/timeZones.js'
import { useCalendar } from './useCalendar.js'
import { useSchedule } from './useSchedule.js'
import { useDialogs, isEditing } from './useDialogs.js'

const workspaceKey = Symbol('schedule workspace')

export function provideWorkspace() {
  const today = ref(new Date())
  const firstDay = ref(weekStart(today.value))
  const modal = ref(null)
  const state = useSchedule(firstDay.value, () => isEditing(modal.value))
  const { schedule, cloudConfigured, canEdit } = state
  const sessions = computed(() => schedule.value.sessions)
  const timeZones = computed(() => schedule.value.timeZones ?? [])
  const browserZoneLabel = computed(() => timeZones.value.find(zone => zone.iana_name === browserTimeZone)?.label ?? browserTimeZone)
  const roomOptions = computed(() => schedule.value.rooms)
  const canManageTeachers = computed(() => cloudConfigured && canEdit.value)

  const calendar = useCalendar({ sessions, firstDay, today, roomOptions })
  const dialogs = useDialogs(modal, state, canManageTeachers)
  const workspace = {
    state: { ...state, sessions, timeZones, browserZoneLabel, roomOptions, canManageTeachers },
    calendar: { ...calendar, firstDay, today },
    dialogs,
  }
  provide(workspaceKey, workspace)
  return workspace
}

export function useWorkspace() {
  const workspace = inject(workspaceKey)
  if (!workspace) throw new Error('Schedule workspace is missing')
  return workspace
}
