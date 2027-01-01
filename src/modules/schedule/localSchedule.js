import {
  browserTiming, exampleRoomUrl, predefinedRooms, roomUrl, sessionDuration, timingFromInput,
} from '../../shared/calendar.js'

const storageKey = 'mawed-schedule-v2'

function readStored(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null')
  } catch {
    return null
  }
}

export function localSchedule() {
  const stored = readStored(storageKey)
  if (Array.isArray(stored?.sessions) && Array.isArray(stored.rooms)) return stored

  const legacy = readStored('mawed-sessions-v1')
  if (!Array.isArray(legacy)) return null
  const sessions = legacy.map(session => session.demo && !roomUrl(session.link) ? { ...session, link: exampleRoomUrl } : session)
  const savedRooms = sessions.map(session => session.room).filter(Boolean)
  return { sessions, rooms: [...new Set([...Object.values(predefinedRooms), ...savedRooms])] }
}

export function withBrowserTimes(schedule) {
  return {
    ...schedule,
    sessions: schedule.sessions.map(session => {
      const timing = session.startsAt && session.endsAt
        ? browserTiming(session.startsAt, session.endsAt)
        : timingFromInput(session.date, session.start, sessionDuration(session))
      return { ...session, ...timing }
    }),
  }
}

export function storeSchedule(schedule) {
  localStorage.setItem(storageKey, JSON.stringify(schedule))
}
