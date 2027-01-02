import { formatTime } from '../../../shared/utils/calendar.js'

// Endpoints originate on devices. Restrict outbound requests even for stored records.
export function allowedPushEndpoint(endpoint) {
  try {
    const url = new URL(endpoint)
    return url.protocol === 'https:' && !url.port && !url.username && !url.password &&
      /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/.test(url.hostname)
  } catch {
    return false
  }
}

export function pushPayload(reminder) {
  const time = formatTime(reminder.local_time.slice(0, 5))
  return JSON.stringify({
    title: reminder.reminder_kind === 'start' ? 'حان موعد الحلقة الآن' : 'تذكير بموعد الحلقة',
    body: `${reminder.title} · ${time} بتوقيت ${reminder.time_zone_label}`,
    tag: JSON.stringify([reminder.session_id, reminder.starts_at, reminder.reminder_kind]),
  })
}

export async function sendPush(reminder, prepare, send) {
  const ttl = Math.floor((Date.parse(reminder.expires_at) - Date.now()) / 1000)
  if (!allowedPushEndpoint(reminder.endpoint) || !(ttl > 0)) return { status: 'failed' }
  let request
  try {
    request = prepare({
      endpoint: reminder.endpoint,
      keys: { p256dh: reminder.p256dh, auth: reminder.auth },
    }, pushPayload(reminder), ttl)
  } catch {
    return { status: 'failed', reason: 'invalid_push_request' }
  }
  const response = await send(reminder.endpoint, {
    method: 'POST', headers: request.headers, body: request.body,
    signal: AbortSignal.timeout(8000), redirect: 'error',
  })
  await response.body?.cancel().catch(() => {})
  if (response.ok) return { status: 'sent' }
  if ([404, 410].includes(response.status)) return { status: 'expired' }
  if (response.status === 429 || response.status >= 500) {
    const retry = response.headers.get('Retry-After')
    const delay = retry && /^\d+$/.test(retry) ? Number(retry) : (Date.parse(retry) - Date.now()) / 1000
    return { status: 'retry', retrySeconds: delay > 0 ? Math.min(Math.ceil(delay), 86400) : 60 }
  }
  return { status: 'failed', reason: `push_${response.status}` }
}
