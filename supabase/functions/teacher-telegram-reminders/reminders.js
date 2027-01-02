import { sendPush } from './push.js'
import { formatTime, roomUrl } from '../../../shared/utils/calendar.js'

const dateFormatter = new Intl.DateTimeFormat('ar-EG', { dateStyle: 'full', timeZone: 'UTC' })
const maxMessageLength = 4096

export function formatTeacherReminder(reminder) {
  return buildTeacherMessage(reminder).text
}

export function buildTeacherMessage(reminder) {
  const date = dateFormatter.format(new Date(`${reminder.local_date}T12:00:00Z`))
  const start = formatTime(reminder.local_time.slice(0, 5))
  const link = roomUrl(reminder.meeting_url)
  const notes = reminder.notes?.trim()
  let text = ''
  const entities = []
  // Telegram and JS both count UTF-16 units. Explicit ranges keep teacher
  // content literal, even with emojis, markup or line breaks.
  function line(value, type, separator = '\n') {
    if (text) text += separator
    if (type) entities.push({ type, offset: text.length, length: value.length })
    text += value
  }

  line(reminder.reminder_kind === 'start' ? '🟢 حان موعد الحلقة الآن' : '🔔 تذكير بموعد الحلقة', 'bold')
  line('أكاديمية إتقان لتعليم وتجويد القرآن')
  line(`📖 ${reminder.title}`, 'bold', '\n\n')
  line(`🗓 ${date}`)
  line(`🕒 ${start} بتوقيت ${reminder.time_zone_label ?? reminder.time_zone}`, 'bold')

  if (notes && /[^\s\p{Cf}]/u.test(notes)) {
    line('📝 ملاحظات الحلقة', 'bold', '\n\n')
    const room = maxMessageLength - text.length - 1
    const visible = notes.length <= room ? notes
      : notes.slice(0, room - 1).replace(/[\uD800-\uDBFF]$/, '').trimEnd() + '…'
    line(visible, 'blockquote')
  }

  return {
    text, entities,
    reply_markup: link ? { inline_keyboard: [[{ text: '🔗 دخول الحلقة', url: link }]] } : undefined,
    link_preview_options: { is_disabled: true },
  }
}

// Telegram URLs contain credentials. Never log a raw error, response or request.
function transportFailure(error) {
  if (error?.name === 'TimeoutError' || error?.name === 'AbortError') return 'timeout'
  const code = error?.cause?.code ?? error?.code
  if (['ENOTFOUND', 'EAI_AGAIN'].includes(code) || /\bdns error\b|failed to lookup address/i.test(error?.message)) return 'dns'
  if (code === 'ECONNREFUSED' || /\bconnection refused\b/i.test(error?.message)) return 'refused'
  return 'transport'
}

async function checkTelegram(token, webhookUrl, send) {
  // Read-only probe for operators. Never claim a reminder or address a chat.
  try {
    const response = await send(`https://api.telegram.org/bot${token}/getWebhookInfo`, {
      signal: AbortSignal.timeout(8000), redirect: 'error',
    })
    const result = await response.json().catch(() => null)
    if (!response.ok || !result?.ok) {
      return Response.json({ error: 'telegram', http: response.status }, { status: 502 })
    }
    const linked = Boolean(webhookUrl && result.result?.url === webhookUrl)
    return Response.json({ webhook_matches: linked }, { status: linked ? 200 : 409 })
  } catch (error) {
    return Response.json({ error: transportFailure(error) }, { status: 502 })
  }
}

async function sendReminder(token, reminder, send) {
  let message
  try {
    message = buildTeacherMessage(reminder)
  } catch {
    return { status: 'failed', reason: 'invalid_reminder' }
  }
  try {
    const response = await send(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: Number(reminder.chat_id), ...message }),
      signal: AbortSignal.timeout(8000), redirect: 'error',
    })
    const result = await response.json().catch(() => null)
    if (response.ok && result?.ok === true) return { status: 'sent' }
    if (result?.ok !== false) return { status: 'uncertain', reason: `response_${response.status}` }

    const code = Number.isInteger(result.error_code) ? result.error_code : response.status
    if (code === 429) {
      const delay = result.parameters?.retry_after
      return { status: 'retry', retrySeconds: Number.isSafeInteger(delay) && delay > 0 ? Math.min(delay, 86400) : 60 }
    }
    return { status: code >= 500 ? 'retry' : 'failed', reason: `telegram_${code}` }
  } catch (error) {
    const reason = transportFailure(error)
    // Only connection failures known to occur before delivery are safe to retry.
    return { status: ['dns', 'refused'].includes(reason) ? 'retry' : 'uncertain', reason }
  }
}

async function drain(queue, deadline) {
  for (let count = 0; count < 25 && Date.now() < deadline; count++) {
    const reminder = await queue.claim()
    if (!reminder) break
    let result
    try {
      result = await queue.deliver(reminder)
    } catch (error) {
      const reason = transportFailure(error)
      result = { status: ['dns', 'refused'].includes(reason) ? 'retry' : 'uncertain', reason }
    }
    if (result.status === 'expired') await queue.expire(reminder.attempt_id)
    else await queue.finish(reminder.attempt_id, result.status, result.retrySeconds ?? 60)
    if (result.reason) console.warn('Teacher reminder', queue.name, result.status, result.reason)
    if (queue.name === 'telegram' && result.retrySeconds) break
  }
}

export async function handleTeacherReminders(request, { secret, token, webhookUrl, claim, finish, push, send = fetch }) {
  if (request.method !== 'POST') return new Response(null, { status: 405 })
  if (!secret || request.headers.get('Authorization') !== `Bearer ${secret}`) return new Response(null, { status: 403 })
  token = token?.trim()
  const telegramReady = /^\d+:[A-Za-z0-9_-]{20,}$/.test(token)
  const check = new URL(request.url).searchParams.get('check')
  if (!telegramReady && (!push || check !== null)) {
    console.error('Telegram bot token is missing or malformed')
    return Response.json({ error: 'invalid_token_format' }, { status: 503 })
  }
  if (check !== null) {
    return check === 'telegram' ? checkTelegram(token, webhookUrl, send) : new Response(null, { status: 400 })
  }

  const deadline = Date.now() + 40_000
  const workers = []
  if (telegramReady) workers.push(drain({
    name: 'telegram', claim, finish, deliver: reminder => sendReminder(token, reminder, send),
  }, deadline))
  if (push) workers.push(drain({
    name: 'push', claim: push.claim, expire: push.expire, finish,
    deliver: reminder => sendPush(reminder, push.prepare, send),
  }, deadline))

  const results = await Promise.allSettled(workers)
  if (results.some(result => result.status === 'rejected')) {
    console.error('Teacher reminder queue could not be processed')
    return new Response(null, { status: 503 })
  }
  return new Response(null, { status: 204 })
}
