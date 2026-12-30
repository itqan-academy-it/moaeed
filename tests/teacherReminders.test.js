import assert from 'node:assert/strict'
import test from 'node:test'
import { handleTeacherReminders } from '../supabase/functions/teacher-telegram-reminders/reminders.js'

const token = '12345:fixture_token_for_testing_only'
const webhookUrl = 'https://example.test/functions/v1/teacher-telegram'
const request = (query = '', secret = 'fixture') => new Request(`https://example.test/worker${query}`, {
  method: 'POST', headers: { Authorization: `Bearer ${secret}` },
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
