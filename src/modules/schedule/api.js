import { result, supabase } from '../../shared/supabase.js'
import { browserTiming, normalizeSessionColor } from '../../shared/calendar.js'
import { sessionFields } from '../sessions/api.js'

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

export function importSchedule(schedule) {
  return result(supabase.rpc('import_schedule', {
    p_rooms: schedule.rooms,
    p_sessions: schedule.sessions.map(session => ({
      ...sessionFields(session), room: session.room || '', completed: Boolean(session.completed), notes: session.notes || '',
    })),
  }))
}
