import assert from 'node:assert/strict'
import test from 'node:test'
import { copySessionToDate, timingFromInput } from '../shared/utils/calendar.js'
import { formatWhatsAppDay } from '../app/features/sharing/utils/whatsapp.ts'

const day = { key: '2026-12-30' }
const zone = { label: 'مكة المكرمة', iana_name: 'Asia/Riyadh' }
const session = {
  id: 'first', title: 'تلاوة', teacher: 'أحمد', room: 'أ', link: 'https://example.test/lesson',
  ...timingFromInput(day.key, '09:00', 60), completed: true, notes: 'مراجعة\nسورة الكهف', revision: 2,
}
const schedule = [
  session,
  { id: 'second', title: 'حفظ', teacher: 'محمود', ...timingFromInput(day.key, '10:00', 30), notes: '   ' },
  { ...session, id: 'unassigned', teacher: '', notes: 'hidden' },
]

test('WhatsApp omits status and notes unless independently selected', () => {
  const plain = formatWhatsAppDay(day, schedule, zone)
  assert.doesNotMatch(plain, /مراجعة|الحالة|الملاحظات|hidden/)
  for (const includeNotes of [true, false]) {
    for (const includeStatus of [true, false]) {
      const text = formatWhatsAppDay(day, schedule, zone, { includeNotes, includeStatus })
      assert.equal(text.includes(session.notes), includeNotes)
      assert.equal(text.match(/الملاحظات/g)?.length ?? 0, includeNotes ? 1 : 0)
      assert.equal(text.includes('الحالة · مكتملة'), includeStatus)
      assert.equal(text.includes('الحالة · غير مكتملة'), includeStatus)
      assert.ok(text.includes(session.link))
      assert.doesNotMatch(text, /hidden/)
    }
  }
})

test('repeats and copied weeks leave progress on the original occurrence', () => {
  const copy = copySessionToDate(session, '2027-01-06')
  assert.equal(copy.teacher, session.teacher)
  assert.equal(copy.title, session.title)
  for (const key of ['completed', 'notes', 'revision']) assert.equal(key in copy, false)
  assert.equal(session.completed, true)
  assert.equal(session.notes, 'مراجعة\nسورة الكهف')
})
