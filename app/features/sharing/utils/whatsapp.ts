import type { Session, SessionInput, TimeZone } from '#shared/types/schedule.ts'
import {
  dateLabel, dayNames, endDayLabel, hasAssignedTeacher, hijriCalendar, roomUrl, toClockTime,
} from '#shared/utils/calendar.js'
import { zonedTime } from '#shared/utils/timeZones.js'

type MessageOptions = { includeNotes?: boolean, includeStatus?: boolean }

const academy = 'أكاديمية إتقان'
const verse = 'وَلَقَدْ يَسَّرْنَا الْقُرْآنَ لِلذِّكْرِ فَهَلْ مِنْ مُدَّكِرٍ'
const sessionDivider = '\n\n──────────\n\n'
const roomDivider = '\n\n◆━━━━━━━━━━◆\n\n'

function oneLine(value?: string) {
  return (value || '').replace(/\s+/g, ' ').trim()
}

function bold(value: string) {
  return `*${oneLine(value).replace(/\*/g, '')}*`
}

function formatMessageTime(time: string) {
  const { hour, minute } = toClockTime(time)
  const hourOfDay = Number(time.split(':')[0]) % 24
  const clock = `${hour}:${minute}`
  if (hourOfDay === 0 && minute === '00') return `${clock} منتصف الليل`
  if (hourOfDay < 6) return `${clock} فجرًا`
  if (hourOfDay < 12) return `${clock} صباحًا`
  if (hourOfDay < 14) return `${clock} ظهرًا`
  if (hourOfDay < 17) return `${clock} عصرًا`
  return `${clock} مساءً`
}

function formatSession(session: Session, link: string | undefined, { includeStatus, includeNotes }: MessageOptions) {
  const teacher = oneLine(session.teacher)
  const coordinator = oneLine(session.coordinator)
  const notes = includeNotes && session.notes?.trim()
  const nextDay = session.endsNextDay ? ` (${endDayLabel(session)})` : ''
  return [
    `▫️ ${bold(session.title)}`,
    `⏰ من ${formatMessageTime(session.start)} إلى ${formatMessageTime(session.end)}${nextDay}`,
    `📖 المعلّم · ${teacher}`,
    coordinator && `👤 المشرف · ${coordinator}`,
    includeStatus && (session.completed ? '✅ الحالة · مكتملة' : '◯ الحالة · غير مكتملة'),
    notes && `📝 الملاحظات · ${notes}`,
    link && `🔗 ${link}`,
  ].filter(Boolean).join('\n')
}

function formatRoom(name: string, sessions: Session[], options: MessageOptions) {
  const links = sessions.map(session => roomUrl(session.link))
  const sharedLink = links.every(link => link === links[0]) ? links[0] : ''
  const header = [`🕌 ${bold(name || 'حلقات بدون غرفة محددة')}`, sharedLink && `🔗 ${sharedLink}`].filter(Boolean).join('\n')
  const sessionList = sessions.map((session, index) => formatSession(session, sharedLink ? '' : links[index], options)).join(sessionDivider)
  return `${header}\n\n${sessionList}`
}

function formatDay(dateKey: string, sessions: Session[], options: MessageOptions) {
  const date = new Date(`${dateKey}T12:00:00`)
  const name = dayNames[(date.getDay() + 1) % 7]!
  const rooms = new Map<string, Session[]>()
  for (const session of sessions) {
    const name = oneLine(session.room)
    if (!rooms.has(name)) rooms.set(name, [])
    rooms.get(name)!.push(session)
  }
  const names = [...rooms.keys()].filter(Boolean).sort((a, b) => a.localeCompare(b, 'ar', { numeric: true }))
  if (rooms.has('')) names.push('')
  const heading = `🗓️ ${bold(name)} · ${dateLabel(date, hijriCalendar)}\n${dateLabel(date)}`
  const roomList = names.map(name => formatRoom(name, rooms.get(name)!, options)).join(roomDivider)
  return `${heading}\n\n${roomList}`
}

export function formatWhatsAppDay(
  day: { key: string }, schedule: (Session & SessionInput)[], zone: TimeZone | undefined, options: MessageOptions = {},
) {
  if (!zone) return ''
  // Share exactly the sessions selected in the browser. In the recipients'
  // zone these may start on different days, even in a different week.
  const sessions = schedule.filter(session => session.date === day.key && hasAssignedTeacher(session))
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))
  if (!sessions.length) return ''
  const days = new Map<string, Session[]>()
  for (const session of sessions) {
    const start = zonedTime(session.startsAt, zone)
    const end = zonedTime(session.endsAt, zone)
    if (!days.has(start.date)) days.set(start.date, [])
    days.get(start.date)!.push({
      ...session, date: start.date, start: start.time, end: end.time, endDate: end.date, endsNextDay: start.date !== end.date,
    })
  }

  const header = [
    `🌿 ${bold(verse)}`,
    '',
    bold(academy),
    bold('جدول حلقات القرآن الكريم للرجال'),
    `🕒 ${bold(`جميع المواعيد بتوقيت ${zone.label}`)}`,
  ].join('\n')

  const sections = [...days].map(([date, entries]) => formatDay(date, entries, options))
  return [header, ...sections, 'بارك الله فيكم وفي أوقاتكم.'].join('\n\n')
}
