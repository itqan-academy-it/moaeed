import { browserTimeZone } from '#shared/utils/timeZones.js'
import { result, type DatabaseClient } from '../../../services/supabase.ts'
import { browserTiming, normalizeSessionColor } from '#shared/utils/calendar.js'
import type { Json, Tables } from '#shared/types/database.types.ts'
import type { Schedule } from '#shared/types/schedule.ts'
import { sessionFields } from '../../sessions/services/api.ts'

// get_schedule returns JSONB, so the generator cannot infer its nested table rows.
function isRecord(value: Json): value is Record<string, Json> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isRoom(value: Json): value is Tables<'rooms'> {
  return isRecord(value) && typeof value.id === 'string' && typeof value.name === 'string'
}

function isTimeZone(value: Json): value is Tables<'time_zones'> {
  return isRecord(value) && typeof value.id === 'string' && typeof value.label === 'string'
    && typeof value.utc_offset_minutes === 'number'
    && (value.iana_name === null || typeof value.iana_name === 'string')
}

function isSession(value: Json): value is Tables<'sessions'> {
  if (!isRecord(value)) return false
  const textFields = ['id', 'title', 'teacher', 'coordinator', 'color', 'meeting_url']
  return textFields.every(field => typeof value[field] === 'string')
    && typeof value.starts_at === 'string' && Number.isFinite(Date.parse(value.starts_at))
    && typeof value.ends_at === 'string' && Number.isFinite(Date.parse(value.ends_at))
    && typeof value.demo === 'boolean'
    && (value.room_id === null || typeof value.room_id === 'string')
    && (value.teacher_id === null || typeof value.teacher_id === 'string')
}

export async function readSchedule(client: DatabaseClient) {
  const payload = await result(client.rpc('get_schedule'))
  if (!isRecord(payload)) throw new Error('Invalid schedule response')
  const { rooms, sessions, time_zones: timeZones } = payload
  if (!Array.isArray(timeZones)) throw Object.assign(new Error('UTC migration required'), { code: 'UTC_MIGRATION' })
  if (!timeZones.every(isTimeZone) || !Array.isArray(rooms) || !rooms.every(isRoom)
    || !Array.isArray(sessions) || !sessions.every(isSession)) {
    throw new Error('Invalid schedule rows')
  }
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
      room: session.room_id ? names.get(session.room_id) ?? '' : '',
      link: session.meeting_url,
      demo: session.demo,
      color: normalizeSessionColor(session.color),
    })),
  }
}

export async function readScheduleMembership(client: DatabaseClient) {
  return await result(client.rpc('is_schedule_member')) === true
}

export function importSchedule(client: DatabaseClient, schedule: Schedule) {
  return result(client.rpc('import_schedule', {
    p_rooms: schedule.rooms,
    p_sessions: schedule.sessions.map(session => {
      const { startsAt, endsAt } = session
      if (!startsAt || !endsAt) throw new Error('Cannot import a session without UTC timing')
      return {
        ...sessionFields({ ...session, startsAt, endsAt }),
        room: session.room || '',
        completed: Boolean(session.completed),
        notes: session.notes || '',
      }
    }),
  }))
}

export function replaceWeek(client: DatabaseClient, source: string, target: string, expectedIds: string[]) {
  return result(client.rpc('replace_schedule_week', {
    p_source: source, p_target: target, p_expected_ids: expectedIds, p_time_zone: browserTimeZone,
  }))
}
