import type { Tables } from './database.types.ts'

export type TimeZone = Tables<'time_zones'>
export type Teacher = Pick<Tables<'teachers'>,
  'id' | 'name' | 'time_zone' | 'alerts_enabled' | 'telegram_linked_at' | 'telegram_invite_expires_at'
>

type SessionDetails = {
  id: string
  title: string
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

export type SessionInput = SessionDetails & {
  startsAt: string
  endsAt: string
}

// Pre-UTC browser data can lack instants, e.g. when a local time falls in a DST gap.
export type Session = SessionDetails & {
  startsAt?: string
  endsAt?: string
  date: string
  start: string
  end: string
  endDate?: string
  endsNextDay?: boolean
  revision?: number
}

export type Schedule = {
  rooms: string[]
  sessions: Session[]
  timeZones?: TimeZone[]
  roomIds?: Map<string, string>
}

export type CalendarDay = {
  key: string
  date: Date
  name: string
  number: string
  label: string
}
