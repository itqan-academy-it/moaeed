import assert from 'node:assert/strict'
import test from 'node:test'

process.env.TZ = 'Africa/Cairo'
const { browserDayRange, browserTiming, copySessionToDate, sessionDuration, timingFromInput } = await import('../shared/utils/calendar.js')
const { formatOffset, zonedTime } = await import('../shared/utils/timeZones.js')
const { formatWhatsAppDay } = await import('../app/features/sharing/utils/whatsapp.ts')
const { handleTeacherReminders } = await import('../supabase/functions/teacher-telegram-reminders/reminders.js')

const cairo = { label: 'القاهرة', iana_name: 'Africa/Cairo', utc_offset_minutes: 120 }
const makkah = { label: 'مكة المكرمة', iana_name: 'Asia/Riyadh', utc_offset_minutes: 180 }

test('browser input, overnight sessions and UTC round trip', () => {
  const slot = timingFromInput('2026-12-30', '23:45', 75)
  assert.equal(slot.startsAt, '2026-12-30T21:45:00.000Z')
  assert.equal(slot.endsAt, '2026-12-30T23:00:00.000Z')
  assert.equal(slot.endDate, '2026-12-31')
  assert.equal(slot.end, '01:00')
  assert.deepEqual(browserTiming(slot.startsAt, slot.endsAt), slot)
  assert.deepEqual(zonedTime(slot.startsAt, makkah), { date: '2026-12-31', time: '00:45', offset: 180 })
})

test('fixed offsets support signed fractional hours, date changes and year boundaries', () => {
  assert.equal(formatOffset(-210), 'UTC-03:30')
  assert.equal(formatOffset(345), 'UTC+05:45')
  assert.deepEqual(zonedTime('2027-01-01T00:10Z', { utc_offset_minutes: -210 }),
    { date: '2026-12-31', time: '20:40', offset: -210 })
  assert.deepEqual(zonedTime('2026-12-31T23:50Z', { utc_offset_minutes: 345 }),
    { date: '2027-01-01', time: '05:35', offset: 345 })
})

test('Cairo uses the offset at the session, and copying preserves browser clock and elapsed duration', () => {
  const spring = timingFromInput('2026-04-23', '23:30', 60)
  assert.equal(spring.end, '01:30')
  assert.equal(zonedTime(spring.startsAt, cairo).offset, 120)
  assert.equal(zonedTime(spring.endsAt, cairo).offset, 180)
  const copy = copySessionToDate({ ...spring, id: 'lesson' }, '2026-04-30')
  assert.equal(copy.start, '23:30')
  assert.equal(copy.startsAt, '2026-04-30T20:30:00.000Z')
  assert.equal(sessionDuration(copy), 60)
  assert.equal(timingFromInput('2026-04-24', '00:30', 60), null)
  const later = '2026-10-29T21:30:00.000Z'
  assert.equal(timingFromInput('2026-10-29', '23:30', 60, later).startsAt, later)
})

test('local day deletion uses both midnight boundaries on 23 and 25 hour days', () => {
  assert.deepEqual(browserDayRange('2026-04-24'),
    { start: '2026-04-23T22:00:00.000Z', end: '2026-04-24T21:00:00.000Z' })
  assert.deepEqual(browserDayRange('2026-10-29'),
    { start: '2026-10-28T21:00:00.000Z', end: '2026-10-29T22:00:00.000Z' })
})

test('WhatsApp waits for a zone and groups selected lessons by recipient date', () => {
  const day = { key: '2026-12-31' }
  const sessions = [
    { title: 'الأولى', teacher: 'أحمد', ...timingFromInput(day.key, '19:00', 60) },
    { title: 'الثانية', teacher: 'علي', ...timingFromInput(day.key, '23:30', 60) },
    { title: 'معلقة', teacher: '', ...timingFromInput(day.key, '12:00', 60) },
    { title: 'أخرى', teacher: 'زيد', ...timingFromInput('2027-01-01', '01:00', 60) },
  ]
  assert.equal(formatWhatsAppDay(day, sessions, null), '')
  const message = formatWhatsAppDay(day, sessions, makkah)
  assert.match(message, /بتوقيت مكة المكرمة/)
  assert.match(message, /الخميس.*الأولى.*8:00.*الجمعة.*الثانية.*12:30/s)
  assert.doesNotMatch(message, /معلقة|أخرى|القاهرة/)
  const local = formatWhatsAppDay(day, sessions, cairo)
  assert.match(local, /القاهرة.*7:00.*11:30.*اليوم التالي/s)
  assert.doesNotMatch(local, /الجمعة/)
})

test('Telegram sends the date and time supplied for each teacher independently of the browser', async () => {
  const pending = [
    { chat_id: '101', local_time: '00:30:00', local_date: '2027-01-01', time_zone_label: makkah.label },
    { chat_id: '102', local_time: '23:30:00', local_date: '2026-12-31', time_zone_label: cairo.label },
  ]
  const sent = []
  const response = await handleTeacherReminders(new Request('https://example.test', {
    method: 'POST', headers: { Authorization: 'Bearer fixture' },
  }), {
    token: '12345:fixture_token_for_testing_only', secret: 'fixture',
    claim: async () => pending.length ? { ...pending.shift(), title: 'تلاوة' } : null,
    finish: async (_, status) => assert.equal(status, 'sent'),
    send: async (_, options) => {
      sent.push(JSON.parse(options.body))
      return Response.json({ ok: true })
    },
  })
  assert.equal(response.status, 204)
  assert.deepEqual(sent.map(item => item.chat_id), [101, 102])
  assert.match(sent[0].text, /الجمعة.*\n🕒 12:30 ص بتوقيت مكة المكرمة/)
  assert.match(sent[1].text, /الخميس.*\n🕒 11:30 م بتوقيت القاهرة/)
})
