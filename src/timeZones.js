export const defaultTeacherTimeZone = 'Africa/Cairo'
export const browserTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone

const formatters = new Map()

export function formatOffset(minutes) {
  const amount = Math.abs(minutes)
  const hours = String(Math.floor(amount / 60)).padStart(2, '0')
  const rest = String(amount % 60).padStart(2, '0')
  return `UTC${minutes < 0 ? '-' : '+'}${hours}:${rest}`
}

// Use the rules in effect at the actual instant, including Cairo's seasonal changes.
export function zonedTime(instant, zone) {
  const date = new Date(instant)
  if (!zone.iana_name) {
    const shifted = new Date(date.getTime() + zone.utc_offset_minutes * 60000).toISOString()
    return { date: shifted.slice(0, 10), time: shifted.slice(11, 16), offset: zone.utc_offset_minutes }
  }

  if (!formatters.has(zone.iana_name)) {
    formatters.set(zone.iana_name, new Intl.DateTimeFormat('en-GB', {
      timeZone: zone.iana_name, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }))
  }
  const parts = formatters.get(zone.iana_name).formatToParts(date)
  const { year, month, day, hour, minute } = Object.fromEntries(parts.map(({ type, value }) => [type, value]))
  const offset = Date.UTC(year, month - 1, day, hour, minute) / 60000 - Math.floor(date.getTime() / 60000)
  return { date: `${year}-${month}-${day}`, time: `${hour}:${minute}`, offset }
}

export function zoneOption(zone, instant = new Date()) {
  return `${zone.label} (\u2066${formatOffset(zonedTime(instant, zone).offset)}\u2069)`
}
