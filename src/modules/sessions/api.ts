import { result, type DatabaseClient } from '../../shared/supabase.ts'
import { browserDayRange, normalizeSessionColor, roomUrl } from '../../shared/calendar.js'
import { browserTimeZone } from '../../shared/timeZones.js'

export type SessionInput = {
  id: string
  title: string
  startsAt: string
  endsAt: string
  teacher: string
  teacherId?: string | null
  coordinator?: string
  room?: string
  link: string
  demo?: boolean
  color?: string
  completed?: boolean
  notes?: string
}

export function sessionFields(session: SessionInput) {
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

export function writeSession(client: DatabaseClient, session: SessionInput, roomId: string | null, { updating = false } = {}) {
  const fields = { ...sessionFields(session), room_id: roomId }
  const table = client.from('sessions')
  if (updating) return result(table.update(fields).eq('id', session.id).select('id').single())
  return result(table.insert(fields))
}

export function writeSessionCopies(client: DatabaseClient, sessions: SessionInput[], roomIds: Map<string, string>) {
  const rows = sessions.map(session => ({ ...sessionFields(session), room_id: roomIds.get(session.room ?? '') ?? null }))
  return result(client.from('sessions').upsert(rows, { onConflict: 'id', ignoreDuplicates: true }))
}

export function deleteSession(client: DatabaseClient, id: string) {
  return result(client.from('sessions').delete().eq('id', id).select('id').single())
}

export function replaceWeek(client: DatabaseClient, source: string, target: string, expectedIds: string[]) {
  return result(client.rpc('replace_schedule_week', {
    p_source: source, p_target: target, p_expected_ids: expectedIds, p_time_zone: browserTimeZone,
  }))
}

export function deleteSessionsOnDate(client: DatabaseClient, date: string) {
  const { start, end } = browserDayRange(date)
  return result(client.from('sessions').delete().gte('starts_at', start).lt('starts_at', end))
}

export function deleteExamples(client: DatabaseClient) {
  return result(client.from('sessions').delete().eq('demo', true))
}
