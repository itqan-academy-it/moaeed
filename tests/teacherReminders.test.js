import assert from 'node:assert/strict'
import test from 'node:test'
import { buildTeacherMessage, formatTeacherReminder, handleTeacherReminders } from '../supabase/functions/teacher-telegram-reminders/reminders.js'

const token = '12345:fixture_token_for_testing_only'
const webhookUrl = 'https://example.test/functions/v1/teacher-telegram'
const request = (query = '', secret = 'fixture') => new Request(`https://example.test/worker${query}`, {
  method: 'POST', headers: { Authorization: `Bearer ${secret}` },
})

const lesson = {
  chat_id: '12345', title: 'التلاوة', meeting_url: 'https://example.test/lesson',
  local_date: '2026-12-30', local_time: '19:30:00', time_zone_label: 'مكة المكرمة',
}

test('the advance and start messages use the latest note and the same teacher-local time', async () => {
  const alerts = [
    { ...lesson, attempt_id: 'a', reminder_kind: 'advance', notes: '  مراجعة\nسورة الكهف  ' },
    { ...lesson, attempt_id: 'b', reminder_kind: 'start', notes: 'تعديل المراجعة' },
  ]
  const messages = []
  const outcomes = []
  const response = await handleTeacherReminders(request(), {
    token, secret: 'fixture', claim: () => alerts.shift(),
    finish: (id, status) => outcomes.push([id, status]),
    send: async (_, options) => {
      messages.push(JSON.parse(options.body))
      return Response.json({ ok: true })
    },
  })
  assert.equal(response.status, 204)
  assert.deepEqual(outcomes, [['a', 'sent'], ['b', 'sent']])
  assert.equal(messages.length, 2)
  for (const { text, chat_id, entities, reply_markup } of messages) {
    assert.equal(chat_id, 12345)
    assert.match(text, /7:30 م بتوقيت مكة المكرمة/)
    assert.ok(text.includes('📖 التلاوة'))
    assert.equal(text.includes(lesson.meeting_url), false)
    assert.deepEqual(reply_markup.inline_keyboard, [[{ text: '🔗 دخول الحلقة', url: lesson.meeting_url }]])
    const bold = entities.filter(item => item.type === 'bold').map(item => text.slice(item.offset, item.offset + item.length))
    assert.deepEqual(bold, [text.split('\n')[0], '📖 التلاوة', '🕒 7:30 م بتوقيت مكة المكرمة', '📝 ملاحظات الحلقة'])
  }
  assert.match(messages[0].text, /^🔔 تذكير بموعد الحلقة.*ملاحظات الحلقة\nمراجعة\nسورة الكهف$/s)
  assert.match(messages[1].text, /^🟢 حان موعد الحلقة الآن.*ملاحظات الحلقة\nتعديل المراجعة$/s)
  assert.doesNotMatch(messages[1].text, /سورة الكهف/)
})

test('blank notes leave no heading, quote or extra space on either alert', () => {
  for (const reminder_kind of ['advance', 'start']) {
    const original = buildTeacherMessage({ ...lesson, reminder_kind })
    assert.doesNotMatch(original.text, /ملاحظات|📝|\s$/)
    assert.ok(!original.entities.some(item => item.type === 'blockquote'))
    for (const notes of [null, undefined, '', '   ', '\r\n\t ', '\u00a0\u200b\u200f']) {
      assert.deepEqual(buildTeacherMessage({ ...lesson, reminder_kind, notes }), original)
    }
  }
})

test('notes use literal text and the button requires a valid meeting link', () => {
  const notes = '📖 مراجعة <الآيات> & **تدريب**\nالسطر الثاني'
  const message = buildTeacherMessage({ ...lesson, title: '📚 <الحفظ>', notes, meeting_url: 'javascript:void(0)' })
  assert.equal(message.reply_markup, undefined)
  const { offset, length } = message.entities.find(item => item.type === 'blockquote')
  assert.equal(message.text.slice(offset, offset + length), notes)
  assert.ok(message.text.includes('📚 <الحفظ>'))
  assert.equal(message.parse_mode, undefined)
})

test('long notes fit one Telegram message with valid quote boundaries', () => {
  const original = formatTeacherReminder(lesson)
  const { text, entities } = buildTeacherMessage({ ...lesson, notes: '📖'.repeat(5000) })
  assert.equal(entities.at(-1).offset + entities.at(-1).length, text.length)
  assert.ok(text.startsWith(original))
  assert.ok(text.endsWith('…'))
  assert.ok(text.length <= 4096)
  assert.equal(text, Buffer.from(text).toString())
})

test('invalid bot configuration cannot consume due reminders', async t => {
  const log = t.mock.method(console, 'error', () => {})
  let claims = 0
  for (const badToken of [undefined, '', 'invalid', `TELEGRAM_BOT_TOKEN=${token}`]) {
    const response = await handleTeacherReminders(request(), {
      token: badToken, secret: 'fixture', claim: () => { claims++ },
    })
    assert.equal(response.status, 503)
    assert.deepEqual(await response.json(), { error: 'invalid_token_format' })
  }
  assert.equal(claims, 0)
  for (const call of log.mock.calls) assert.equal(call.arguments.join(' ').includes(token), false)
})

test('only the cron caller can check the webhook and the check never consumes a reminder', async () => {
  let calls = 0
  let claims = 0
  let url = webhookUrl
  const options = {
    token: ` ${token} `, webhookUrl, secret: 'fixture',
    claim: () => { claims++ },
    send: async endpoint => {
      calls++
      assert.equal(endpoint, `https://api.telegram.org/bot${token}/getWebhookInfo`)
      return Response.json({ ok: true, result: { url } })
    },
  }
  const check = '?check=telegram'
  assert.equal((await handleTeacherReminders(request(check, 'wrong'), options)).status, 403)
  assert.equal((await handleTeacherReminders(request('?check=typo'), options)).status, 400)
  assert.equal(calls, 0)
  const ok = await handleTeacherReminders(request(check), options)
  assert.equal(ok.status, 200)
  assert.deepEqual(await ok.json(), { webhook_matches: true })
  url = 'https://another.example.test/'
  const mismatch = await handleTeacherReminders(request(check), options)
  assert.equal(mismatch.status, 409)
  assert.deepEqual(await mismatch.json(), { webhook_matches: false })
  assert.equal(calls, 2)
  assert.equal(claims, 0)
})

test('connection failures can retry but an ambiguous send is not repeated or logged with credentials', async t => {
  const log = t.mock.method(console, 'warn', () => {})
  const cases = [
    [new TypeError(`dns error: ${token}`), 'retry'],
    [new TypeError('fetch failed', { cause: { code: 'ECONNREFUSED' } }), 'retry'],
    [new DOMException(token, 'TimeoutError'), 'uncertain'],
    [new TypeError(`fetch failed for ${token}`), 'uncertain'],
    [new Response('invalid JSON', { status: 502 }), 'uncertain'],
    [Response.json({ ok: false, error_code: 403, description: token }, { status: 403 }), 'failed'],
    [Response.json({ ok: false, error_code: 429, parameters: { retry_after: 95 } }, { status: 429 }), 'retry', 95],
  ]
  for (const [result, expected, delay = 60] of cases) {
    const pending = [{ attempt_id: 'one', chat_id: '101', local_date: '2026-12-30', local_time: '12:35', title: 'حلقة' }]
    let sends = 0
    const outcomes = []
    const response = await handleTeacherReminders(request(), {
      token, secret: 'fixture', claim: () => pending.shift(),
      finish: (...args) => outcomes.push(args),
      send: async () => {
        sends++
        if (result instanceof Error) throw result
        return result
      },
    })
    assert.equal(response.status, 204)
    assert.equal(sends, 1)
    assert.deepEqual(outcomes, [['one', expected, delay]])
  }
  for (const call of log.mock.calls) assert.equal(call.arguments.join(' ').includes(token), false)
})

const pushLesson = {
  ...lesson, session_id: 's', starts_at: '2030-01-01T10:00:00Z', reminder_kind: 'start',
  endpoint: 'https://fcm.googleapis.com/test/device', p256dh: 'key', auth: 'secret',
  expires_at: new Date(Date.now() + 120000).toISOString(), notes: 'private',
}

test('a Telegram rate limit does not block devices, retries or expired endpoint cleanup', async () => {
  const telegram = [{ ...lesson, attempt_id: 'telegram' }]
  const devices = ['one', 'two', 'three'].map(attempt_id => ({ ...pushLesson, attempt_id }))
  const responses = [201, 410, 503]
  const outcomes = {}
  const response = await handleTeacherReminders(request(), {
    token, secret: 'fixture', claim: () => telegram.shift(),
    finish: (id, status, seconds) => { outcomes[id] = [status, seconds] },
    push: {
      claim: () => devices.shift(),
      expire: id => { outcomes[id] = ['expired'] },
      prepare(subscription, payload, ttl) {
        assert.equal(subscription.endpoint, pushLesson.endpoint)
        assert.ok(ttl > 0 && ttl <= 120)
        assert.equal(payload.includes('private'), false)
        assert.equal(payload.includes(lesson.meeting_url), false)
        assert.match(JSON.parse(payload).title, /الآن/)
        return { headers: {}, body: 'encrypted' }
      },
    },
    send: async (url, options) => {
      if (url.startsWith('https://api.telegram.org/')) {
        return Response.json({ ok: false, error_code: 429, parameters: { retry_after: 95 } })
      }
      assert.equal(options.redirect, 'error')
      assert.equal(options.body, 'encrypted')
      return new Response(null, { status: responses.shift(), headers: { 'Retry-After': '75' } })
    },
  })
  assert.equal(response.status, 204)
  assert.deepEqual(outcomes, {
    telegram: ['retry', 95], one: ['sent', 60], two: ['expired'], three: ['retry', 75],
  })
})

test('push works without Telegram and rejects foreign endpoints, late messages and ambiguous retries', async t => {
  t.mock.method(console, 'warn', () => {})
  const queue = [
    { ...pushLesson, attempt_id: 'foreign', endpoint: 'https://fcm.googleapis.com.example.test/device' },
    { ...pushLesson, attempt_id: 'late', expires_at: new Date(0).toISOString() },
    { ...pushLesson, attempt_id: 'timeout' },
  ]
  let calls = 0
  const outcomes = {}
  const options = {
    secret: 'fixture',
    push: { claim: () => queue.shift(), prepare: () => ({}) },
    finish: (id, status) => { outcomes[id] = status },
    send: async () => { calls++; throw new DOMException('timeout', 'TimeoutError') },
  }
  assert.equal((await handleTeacherReminders(request('', 'bad'), options)).status, 403)
  assert.equal(queue.length, 3)
  assert.equal((await handleTeacherReminders(request(), options)).status, 204)
  assert.equal(calls, 1)
  assert.deepEqual(outcomes, { foreign: 'failed', late: 'failed', timeout: 'uncertain' })
})
