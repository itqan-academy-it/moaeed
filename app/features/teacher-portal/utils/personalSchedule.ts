import type { Session, TimeZone } from '#shared/types/schedule.ts'
import { roomUrl } from '#shared/utils/calendar.js'
import { zonedTime } from '#shared/utils/timeZones.js'

export function personalSchedule(sessions: Session[], teacherId: string, zone: TimeZone, now: number) {
  const today = zonedTime(now, zone).date
  const rows = sessions.flatMap(session => {
    if (session.demo || session.teacherId !== teacherId || !session.startsAt || !session.endsAt) return []
    const start = Date.parse(session.startsAt)
    const end = Date.parse(session.endsAt)
    if (!(end > now && end > start)) return []
    const from = zonedTime(start, zone)
    const until = zonedTime(end, zone)
    return [{
      id: session.id, title: session.title, room: session.room, url: roomUrl(session.link),
      start, end, from, until, live: start <= now,
    }]
  }).sort((a, b) => a.start - b.start)

  // An overnight lesson remains visible today until its actual end instant.
  const current = rows.filter(row => row.live || row.from.date === today)
  const upcoming = rows.filter(row => !row.live && row.from.date !== today)
  return { current, upcoming, next: rows.find(row => !row.live) }
}

export type PersonalSession = ReturnType<typeof personalSchedule>['current'][number]

export function countdown(start: number, now: number) {
  const minutes = Math.ceil((start - now) / 60000)
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor(minutes % 1440 / 60)
  return [days && `${days} يوم`, hours && `${hours} س`, minutes % 60 && `${minutes % 60} د`].filter(Boolean).join(' و')
}
