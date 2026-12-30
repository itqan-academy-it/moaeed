import { createClient } from '@supabase/supabase-js'
import { browserDayRange, browserTiming, normalizeSessionColor, roomUrl } from './calendar.js'
import { browserTimeZone } from './timeZones.js'

const url = import.meta.env.SUPABASE_URL?.trim()
const key = import.meta.env.SUPABASE_PUBLISHABLE_KEY?.trim()

export const cloudConfigured = Boolean(url || key)
export const supabase = connect()

function connect() {
  if (!url || !key) return null
  try {
    return createClient(url, key)
  } catch {
    return null
  }
}

async function result(request) {
  const { data, error } = await request
  if (error) throw error
  return data
}

function sessionFields(session) {
  return {
    id: session.id,
    title: session.title,
    starts_at: session.startsAt,
    ends_at: session.endsAt,
    teacher: session.teacher,
    teacher_id: session.teacherId ?? null,
    coordinator: session.coordinator || '',
    meeting_url: roomUrl(session.link),
    demo: Boolean(session.demo),
    color: normalizeSessionColor(session.color),
  }
}

export async function readSchedule() {
  const { rooms, sessions, time_zones: timeZones } = await result(supabase.rpc('get_schedule'))
  if (!Array.isArray(timeZones)) throw Object.assign(new Error('UTC migration required'), { code: 'UTC_MIGRATION' })
  const names = new Map(rooms.map(room => [room.id, room.name]))

  return {
    timeZones,
    rooms: rooms.map(room => room.name),
    roomIds: new Map(rooms.map(room => [room.name, room.id])),
    sessions: sessions.map(session => ({
      id: session.id,
      title: session.title,
      ...browserTiming(session.starts_at, session.ends_at),
      teacher: session.teacher,
      teacherId: session.teacher_id ?? null,
      coordinator: session.coordinator,
      room: names.get(session.room_id) ?? '',
      link: session.meeting_url,
      demo: session.demo,
      color: normalizeSessionColor(session.color),
    })),
  }
}

export async function readScheduleMembership() {
  return await result(supabase.rpc('is_schedule_member')) === true
}

export async function readSessionProgress() {
  const progress = new Map()
  const pageSize = 500
  for (let offset = 0; ; offset += pageSize) {
    const rows = await result(supabase.from('session_progress').select('session_id,completed,notes,revision')
      .order('session_id').range(offset, offset + pageSize - 1))
    for (const { session_id, ...entry } of rows) progress.set(session_id, entry)
    if (rows.length < pageSize) return progress
  }
}

export async function writeSessionProgress({ id, revision }, { completed, notes }) {
  const table = supabase.from('session_progress')
  // A reset must never discard a note saved by another editor since the dialog opened.
  const query = revision
    ? table.update({ completed, notes, revision: revision + 1 }).eq('session_id', id).eq('revision', revision)
    : table.insert({ session_id: id, completed, notes })
  const { error } = await query.select('session_id').single()
  if (error?.code === '23505' || error?.code === 'PGRST116') {
    throw Object.assign(new Error('Session progress changed'), { code: 'PROGRESS_CHANGED' })
  }
  if (error) throw error
}

export function writeSession(session, roomId, { updating = false } = {}) {
  const fields = { ...sessionFields(session), room_id: roomId }
  const table = supabase.from('sessions')
  if (updating) return result(table.update(fields).eq('id', session.id).select('id').single())
  return result(table.insert(fields))
}

export function writeSessionCopies(sessions, roomIds) {
  const rows = sessions.map(session => ({ ...sessionFields(session), room_id: roomIds.get(session.room) ?? null }))
  return result(supabase.from('sessions').upsert(rows, { onConflict: 'id', ignoreDuplicates: true }))
}

export function deleteSession(id) {
  return result(supabase.from('sessions').delete().eq('id', id).select('id').single())
}

export function replaceWeek(source, target, expectedIds) {
  return result(supabase.rpc('replace_schedule_week', {
    p_source: source, p_target: target, p_expected_ids: expectedIds, p_time_zone: browserTimeZone,
  }))
}

export function deleteSessionsOnDate(date) {
  const { start, end } = browserDayRange(date)
  return result(supabase.from('sessions').delete().gte('starts_at', start).lt('starts_at', end))
}

export function deleteExamples() {
  return result(supabase.from('sessions').delete().eq('demo', true))
}

export function createRoom(name) {
  return result(supabase.from('rooms').insert({ name }))
}

export function changeRoom(id, name) {
  const table = supabase.from('rooms')
  const request = name ? table.update({ name }) : table.delete()
  return result(request.eq('id', id).select('id').single())
}

const teacherFields = 'id,name,time_zone,alerts_enabled,telegram_linked_at,telegram_invite_expires_at'

export function saveTimeZone({ id, label, offsetMinutes, ianaName }) {
  const table = supabase.from('time_zones')
  const fields = { label, utc_offset_minutes: offsetMinutes, iana_name: ianaName }
  const request = id ? table.update(fields).eq('id', id) : table.insert(fields)
  return result(request.select('id').single())
}

export function deleteTimeZone(id) {
  return result(supabase.from('time_zones').delete().eq('id', id).select('id').single())
}

export async function readTeachers() {
  const teachers = []
  const pageSize = 500
  for (let offset = 0; ; offset += pageSize) {
    const page = await result(supabase.from('teachers').select(teacherFields).order('name').order('id')
      .range(offset, offset + pageSize - 1))
    teachers.push(...page)
    if (page.length < pageSize) return teachers
  }
}

export function saveTeacher({ id, name, timeZone, alertsEnabled }) {
  const table = supabase.from('teachers')
  const fields = { name, time_zone: timeZone, alerts_enabled: alertsEnabled }
  const request = id ? table.update(fields).eq('id', id) : table.insert(fields)
  return result(request.select(teacherFields).single())
}

export function readTeacherReminderSettings() {
  return result(supabase.from('teacher_reminder_settings').select('lead_minutes').single())
}

export function saveTeacherReminderLead(leadMinutes) {
  return result(supabase.from('teacher_reminder_settings').update({ lead_minutes: leadMinutes })
    .eq('singleton', true).select('lead_minutes').single())
}

export function deleteTeacher(id) {
  return result(supabase.from('teachers').delete().eq('id', id).select('id').single())
}

export function issueTeacherInvite(id) {
  return result(supabase.rpc('issue_teacher_telegram_invite', { p_teacher_id: id }))
}

export function clearTeacherTelegram(id) {
  return result(supabase.rpc('clear_teacher_telegram', { p_teacher_id: id }))
}

export function importSchedule(schedule) {
  return result(supabase.rpc('import_schedule', {
    p_rooms: schedule.rooms,
    p_sessions: schedule.sessions.map(session => ({
      ...sessionFields(session), room: session.room || '', completed: Boolean(session.completed), notes: session.notes || '',
    })),
  }))
}
