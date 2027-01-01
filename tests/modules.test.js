import assert from 'node:assert/strict'
import test from 'node:test'
import { ref } from 'vue'
import { readPages } from '../app/services/supabase.ts'
import { useRooms } from '../app/features/rooms/composables/useRooms.ts'
import { useSessionEditor } from '../app/features/sessions/composables/useSessionEditor.ts'
import { useWeekCopy } from '../app/features/schedule/composables/useWeekCopy.ts'
import { addDays, dateKey, timingFromInput } from '../shared/utils/calendar.js'

test('Supabase pagination uses inclusive ranges and stops at the first short page', async () => {
  const ranges = []
  const query = () => ({
    range(start, end) {
      ranges.push([start, end])
      return { data: [1, 2, 3, 4].slice(start, end + 1) }
    },
  })
  assert.deepEqual(await readPages(query, 2), [1, 2, 3, 4])
  assert.deepEqual(ranges, [[0, 1], [2, 3], [4, 5]])
})

test('a failed page rejects the whole read with the original Supabase error', async () => {
  const error = { code: '42501' }
  const query = () => ({ range: start => start ? { error } : { data: [1] } })
  await assert.rejects(readPages(query, 1), failure => failure === error)
})

test('room changes follow the active filter and preserve unrelated schedule data', async () => {
  let state = { rooms: ['A'], sessions: [{ room: 'A' }, { room: '' }], timeZones: ['UTC'] }
  const filter = ref('A')
  const { replaceRoom } = useRooms(update => {
    state = update(state)
    return true
  }, filter)
  await replaceRoom('A', 'B')
  assert.equal(filter.value, 'B')
  assert.deepEqual(state.sessions, [{ room: 'B' }, { room: '' }])
  await replaceRoom('B')
  assert.equal(filter.value, null)
  assert.deepEqual(state.rooms, [])
  assert.equal(state.sessions[0].room, '')
  assert.deepEqual(state.timeZones, ['UTC'])
})

test('editing rejects invalid links and preserves progress when saving an overnight session', async () => {
  const session = {
    id: 'one', title: 'Session', teacher: 'Teacher', room: 'A', link: 'invalid',
    ...timingFromInput('2027-01-02', '23:30', 60), notes: 'Original', completed: true,
  }
  let saved
  const editor = useSessionEditor({
    teachers: ref([]), timeZones: ref([]), cloudConfigured: false, roomOptions: ref(['A']), roomFilter: ref(null),
    applyChange(update) {
      saved = update({ sessions: [session] }).sessions[0]
      return true
    },
  })
  editor.startDraft(session)
  await editor.saveSession(true)
  assert.ok(editor.formError.value)
  assert.equal(saved, undefined)
  editor.draft.value.link = 'https://example.org/'
  editor.draft.value.title = ' New title '
  assert.equal(await editor.saveSession(true), session.date)
  assert.equal(saved.title, 'New title')
  assert.equal(saved.endsAt, session.endsAt)
  assert.equal(saved.notes, session.notes)
  assert.equal(saved.completed, true)
})

test('week copy replaces only the target week and clears private progress on copies', async () => {
  const firstDay = ref(new Date(2027, 0, 2, 12))
  const dates = ref(Array.from({ length: 7 }, (_, i) => ({ key: dateKey(addDays(firstDay.value, i)) })))
  const source = { id: 'a', ...timingFromInput('2027-01-03', '09:00', 60), completed: true, notes: 'Private' }
  const sessions = ref([source, { id: 'b', date: '2027-01-09' }, { id: 'c', date: '2027-01-16' }])
  const copy = useWeekCopy({
    firstDay, dates, sessions, sourceSessions: ref([source]), ready: ref(true), busy: ref(false), canEdit: ref(true),
    applyChange(update) {
      sessions.value = update({ sessions: sessions.value }).sessions
      return true
    },
  })
  copy.copyDate.value = '2027-01-08'
  assert.equal(await copy.copySelectedWeek(), undefined)
  copy.copyDate.value = '2027-01-12'
  assert.equal(await copy.copySelectedWeek(), '2027-01-09')
  assert.deepEqual(sessions.value.map(item => item.date), ['2027-01-03', '2027-01-16', '2027-01-10'])
  assert.equal(sessions.value[0].notes, 'Private')
  assert.equal(sessions.value[2].notes, undefined)
  assert.equal(sessions.value[2].completed, undefined)
})
