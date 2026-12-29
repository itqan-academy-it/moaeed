import { formatTime, roomUrl } from '../../../src/calendar.js'

const dateFormatter = new Intl.DateTimeFormat('ar-EG', { dateStyle: 'full', timeZone: 'UTC' })

export function formatTeacherReminder(reminder) {
  const date = dateFormatter.format(new Date(`${reminder.local_date}T12:00:00Z`))
  const start = formatTime(reminder.local_time.slice(0, 5))
  const link = roomUrl(reminder.meeting_url)
  return [
    'أكاديمية إتقان',
    `تذكير بحلقة «${reminder.title}»`,
    `${date}، الساعة ${start} بتوقيت ${reminder.time_zone_label ?? reminder.time_zone}`,
    link && `رابط الدخول ${link}`,
  ].filter(Boolean).join('\n')
}

async function sendReminder(token, reminder, send) {
  try {
    const response = await send(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: Number(reminder.chat_id), text: formatTeacherReminder(reminder),
        link_preview_options: { is_disabled: true },
      }),
      signal: AbortSignal.timeout(5000),
    })
    const result = await response.json()
    if (response.ok && result.ok === true) return { status: 'sent' }
    if (result.ok !== false) return { status: 'uncertain' }

    const code = result.error_code ?? response.status
    if (code === 429) {
      const delay = result.parameters?.retry_after
      return { status: 'retry', retrySeconds: Number.isSafeInteger(delay) && delay > 0 ? Math.min(delay, 86400) : 60 }
    }
    return { status: code >= 500 ? 'retry' : 'failed' }
  } catch {
    return { status: 'uncertain' }
  }
}

export async function handleTeacherReminders(request, { secret, token, claim, finish, send = fetch }) {
  if (request.method !== 'POST') return new Response(null, { status: 405 })
  if (!secret || request.headers.get('Authorization') !== `Bearer ${secret}`) return new Response(null, { status: 403 })
  if (!token) return new Response('Telegram bot token is missing', { status: 503 })

  const deadline = Date.now() + 40_000
  try {
    for (let count = 0; count < 25 && Date.now() < deadline; count++) {
      const reminder = await claim()
      if (!reminder) break
      const result = await sendReminder(token, reminder, send)
      await finish(reminder.attempt_id, result.status, result.retrySeconds ?? 60)
      if (result.status === 'uncertain') console.warn('Teacher reminder delivery could not be confirmed')
      if (result.retrySeconds) break
    }
    return new Response(null, { status: 204 })
  } catch {
    console.error('Teacher reminder queue could not be processed')
    return new Response(null, { status: 503 })
  }
}
