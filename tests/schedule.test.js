import assert from 'node:assert/strict'
import test from 'node:test'
import { localSchedule, withBrowserTimes } from '../app/features/schedule/services/localSchedule.ts'
import { demoSessions, predefinedRooms } from '../app/features/schedule/utils/demoSchedule.ts'
import { hourHeight, layoutDay } from '../app/features/schedule/utils/layoutDay.ts'

test('demo sessions keep their browser dates and times after storage normalization', () => {
  const sessions = demoSessions(new Date(2027, 0, 2, 12))
  const normalized = withBrowserTimes({ rooms: Object.values(predefinedRooms), sessions })
  assert.equal(normalized.sessions.length, 7)
  assert.equal(normalized.sessions[0].date, '2027-01-02')
  assert.equal(normalized.sessions[0].start, '09:00')
  assert.equal(normalized.sessions[0].room, predefinedRooms[101])
  assert.deepEqual(withBrowserTimes(normalized), normalized)
})

test('legacy schedules recover custom rooms and keep rows with unresolved times editable', t => {
  const legacy = [
    { id: 'one', room: 'A', date: '2027-01-02', start: '23:00', end: '01:00', endsNextDay: true },
    { id: 'two', room: 'A', date: '', start: '09:00', end: '10:00' },
  ]
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: key => key === 'mawed-sessions-v1' ? JSON.stringify(legacy) : null },
  })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else delete globalThis.localStorage
  })
  const schedule = withBrowserTimes(localSchedule())
  assert.equal(schedule.rooms.filter(name => name === 'A').length, 1)
  assert.equal(schedule.sessions[0].endDate, '2027-01-03')
  assert.deepEqual(schedule.sessions[1], legacy[1])
})

test('overlapping sessions share columns and later sessions reclaim the full width', () => {
  const blocks = layoutDay([
    { start: '09:00', end: '10:00' },
    { start: '09:30', end: '10:30' },
    { start: '10:30', end: '11:00' },
  ], 9, 3 * hourHeight)
  assert.deepEqual(blocks.map(block => [block.lane, block.columns]), [[0, 2], [1, 2], [0, 1]])
  assert.equal(blocks[1].top, hourHeight / 2)
})
