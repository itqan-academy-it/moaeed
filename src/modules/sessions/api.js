import { result, supabase } from '../../shared/supabase.js'
import { browserDayRange, normalizeSessionColor, roomUrl } from '../../shared/calendar.js'
import { browserTimeZone } from '../../shared/timeZones.js'

export function sessionFields(session) {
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
