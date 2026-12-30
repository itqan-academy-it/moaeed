const locale = 'ar-EG-u-nu-latn'
export const hijriCalendar = 'islamic-umalqura'
const dateFormats = Object.fromEntries(['gregory', hijriCalendar].map(calendar => [calendar, {
  day: new Intl.DateTimeFormat(locale, { calendar, day: 'numeric' }),
  date: new Intl.DateTimeFormat(locale, { calendar, day: 'numeric', month: 'long', year: 'numeric' }),
  weekday: new Intl.DateTimeFormat(locale, { calendar, weekday: 'long', day: 'numeric', month: 'long' }),
}]))

export const hourHeight = 52
export const minutesPerDay = 24 * 60
export const dayNames = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة']
export const sessionColors = [
  { value: 'rose', label: 'وردي' },
  { value: 'lilac', label: 'بنفسجي' },
  { value: 'sage', label: 'أخضر' },
  { value: 'sky', label: 'أزرق' },
  { value: 'gold', label: 'ذهبي' },
  { value: 'coral', label: 'مرجاني' },
  { value: 'teal', label: 'تركوازي' },
  { value: 'peach', label: 'خوخي' },
  { value: 'indigo', label: 'نيلي' },
  { value: 'stone', label: 'رمادي' },
]
export const exampleRoomUrl = 'https://example.com/'
export const predefinedRooms = {
  101: 'قاعة ١٠١',
  103: 'قاعة ١٠٣',
  201: 'قاعة ٢٠١',
  202: 'قاعة ٢٠٢',
}

export function addDays(date, days) {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

export function weekStart(date) {
  return addDays(date, -((date.getDay() + 1) % 7))
}

export function dateKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function normalizeSessionColor(value) {
  return sessionColors.some(color => color.value === value) ? value : sessionColors[0].value
}

export function normalizeName(name) {
  return (name ?? '').normalize('NFKD').replace(/[\p{M}ـ]/gu, '').toLowerCase().trim().replace(/\s+/g, ' ')
}

export function hasAssignedTeacher(session) {
  return Boolean(session.teacher?.trim())
}

export function sessionSeriesId(id) {
  return id.replace(/^repeat:\d{4}-\d{2}-\d{2}:/, '')
}

export function copySessionToDate(session, date) {
  const timing = timingFromInput(date, session.start, sessionDuration(session))
  if (!timing) return null
  const { completed, notes, revision, ...details } = session
  return { ...details, ...timing, id: `repeat:${date}:${sessionSeriesId(session.id)}`, demo: false }
}

export function weekLabel(first, last, calendar = 'gregory') {
  const formatter = dateFormats[calendar].date
  return formatter.formatRange?.(first, last) ?? `${formatter.format(first)} – ${formatter.format(last)}`
}

export function dateLabel(date, calendar = 'gregory') {
  return dateFormats[calendar].date.format(date)
}

export function dayOfMonth(date, calendar = 'gregory') {
  return dateFormats[calendar].day.format(date)
}

export function longDate(date, calendar = 'gregory') {
  return dateFormats[calendar].weekday.format(date)
}

function pad(number) {
  return String(number).padStart(2, '0')
}

export function minutes(time) {
  const [hours, mins] = time.split(':').map(Number)
  return hours * 60 + mins
}

export function toClockTime(time) {
  const [hour, minute] = time.split(':')
  const hours = Number(hour) % 24
  return { hour: hours % 12 || 12, minute, period: hours < 12 ? 'am' : 'pm' }
}

export function toStoredTime({ hour, minute, period }) {
  const hours = Number(hour) % 12 + (period === 'pm' ? 12 : 0)
  return `${pad(hours)}:${pad(minute)}`
}

export function formatTime(time) {
  const { hour, minute, period } = toClockTime(time)
  return `${hour}:${minute} ${period === 'am' ? 'ص' : 'م'}`
}

function clockKey(date) {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function browserTiming(startsAt, endsAt) {
  const start = new Date(startsAt)
  const end = new Date(endsAt)
  const date = dateKey(start)
  const endDate = dateKey(end)
  return {
    startsAt: start.toISOString(), endsAt: end.toISOString(),
    date, start: clockKey(start), endDate, end: clockKey(end), endsNextDay: date !== endDate,
  }
}

export function timingFromInput(date, time, duration, previousStart) {
  if (!date || !Number.isInteger(duration) || duration < 1 || duration >= 2 * minutesPerDay) return null
  // Preserve the original instant when editing the second occurrence of a repeated hour.
  const previous = previousStart && new Date(previousStart)
  const start = previous && dateKey(previous) === date && clockKey(previous) === time
    ? previous : new Date(`${date}T${time}:00`)
  // Date rolls a missing local hour forward during a daylight-saving transition.
  if (dateKey(start) !== date || clockKey(start) !== time) return null
  return browserTiming(start, start.getTime() + duration * 60000)
}

export function sessionDuration(session) {
  if (session.startsAt && session.endsAt) return (Date.parse(session.endsAt) - Date.parse(session.startsAt)) / 60000
  return sessionEndMinutes(session) - minutes(session.start)
}

export function browserDayRange(date) {
  const start = new Date(`${date}T00:00:00`)
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1)
  return { start: start.toISOString(), end: end.toISOString() }
}

export function endDayOffset(session) {
  if (!session.endsNextDay) return 0
  // Date-only strings are parsed in UTC, so each calendar day counts once even on DST boundaries.
  return session.endDate ? (Date.parse(session.endDate) - Date.parse(session.date)) / 86400000 : 1
}

export function endDayLabel(session) {
  const days = endDayOffset(session)
  if (!days) return ''
  return days === 1 ? 'في اليوم التالي' : `يوم ${session.endDate}`
}

export function sessionEndMinutes(session) {
  return minutes(session.end) + endDayOffset(session) * minutesPerDay
}

export function sessionEndsNextDay(session) {
  return sessionEndMinutes(session) >= minutesPerDay
}

export function compareSessionTimes(a, b) {
  return a.start.localeCompare(b.start) || sessionEndMinutes(a) - sessionEndMinutes(b)
}

export function roomUrl(value) {
  if (!/^https?:\/\//i.test(value)) return ''
  try {
    const url = new URL(value)
    if (url.protocol === 'https:' || url.protocol === 'http:') return url.href
  } catch {
    return ''
  }
  return ''
}

export function demoSessions(first) {
  const examples = [
    [0, '09:00', '11:00', 'التلاوة والتصحيح', 'أ. أحمد يوسف', 'أ. عمر عادل', predefinedRooms[101]],
    [0, '13:00', '15:00', 'حفظ سورة الملك', 'أ. عبدالله سمير', 'أ. عمر عادل'],
    [1, '10:00', '12:00', 'مراجعة جزء عمّ', 'أ. معاذ خالد', 'أ. ياسر علي', predefinedRooms[202]],
    [2, '08:30', '10:30', 'أحكام التجويد', 'أ. بلال محمود', 'أ. زيد حسن'],
    [3, '11:00', '13:00', 'تثبيت الحفظ', 'أ. عبدالرحمن إبراهيم', 'أ. ياسر علي', predefinedRooms[103]],
    [4, '09:30', '11:30', 'حفظ سورة الكهف', 'أ. أنس حسن', 'أ. زيد حسن', predefinedRooms[201]],
    [4, '13:00', '15:00', 'المراجعة الجماعية', 'أ. أحمد يوسف', 'أ. عمر عادل'],
  ]

  return examples.map(([day, start, end, title, teacher, coordinator, room = ''], index) => ({
    id: `example-${index}`,
    date: dateKey(addDays(first, day)),
    title, start, end, teacher, coordinator, room, link: exampleRoomUrl, color: 'sage',
    demo: true,
  }))
}

export function layoutDay(sessions, firstHour, timelineHeight) {
  const blocks = sessions.map(session => {
    const start = minutes(session.start)
    const end = Math.min(sessionEndMinutes(session), minutesPerDay)
    const height = Math.max(25, (end - start) / 60 * hourHeight)
    const top = Math.min((start / 60 - firstHour) * hourHeight, timelineHeight - height)
    return { session, top, height, lane: 0, columns: 1 }
  })

  let group = []
  let laneEnds = []
  let groupEnd = 0

  function finishGroup() {
    for (const block of group) block.columns = laneEnds.length
    group = []
    laneEnds = []
  }

  for (const block of blocks) {
    if (block.top >= groupEnd) finishGroup()
    const available = laneEnds.findIndex(end => end <= block.top)
    block.lane = available === -1 ? laneEnds.length : available
    laneEnds[block.lane] = block.top + block.height
    groupEnd = Math.max(...laneEnds)
    group.push(block)
  }
  finishGroup()
  return blocks
}
