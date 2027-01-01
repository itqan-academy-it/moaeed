import type { Schedule } from '#shared/types/schedule.ts'
import {
  browserTiming, roomUrl, sessionDuration, timingFromInput,
} from '#shared/utils/calendar.js'
import { exampleRoomUrl, predefinedRooms } from '../utils/demoSchedule.ts'

const storageKey = 'mawed-schedule-v2'

function readStored(key: string) {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null')
  } catch {
    return null
  }
}

export function localSchedule(): Schedule | null {
  const stored = readStored(storageKey)
  if (Array.isArray(stored?.sessions) && Array.isArray(stored.rooms)) return stored

  const legacy = readStored('mawed-sessions-v1')
  if (!Array.isArray(legacy)) return null
  const sessions = legacy.map(session => session.demo && !roomUrl(session.link) ? { ...session, link: exampleRoomUrl } : session)
  const savedRooms = sessions.map(session => session.room).filter(Boolean)
  return { sessions, rooms: [...new Set([...Object.values(predefinedRooms), ...savedRooms])] }
}

export function withBrowserTimes(schedule: Schedule): Schedule {
  return {
    ...schedule,
    sessions: schedule.sessions.map(session => {
      const timing = session.startsAt && session.endsAt
        ? browserTiming(session.startsAt, session.endsAt)
        : timingFromInput(session.date, session.start, sessionDuration(session))
      if (!timing) return session
      return { ...session, ...timing }
    }),
  }
}

export function storeSchedule(schedule: Schedule) {
  localStorage.setItem(storageKey, JSON.stringify(schedule))
}
