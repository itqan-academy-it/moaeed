import assert from 'node:assert/strict'
import test from 'node:test'
import { accessRedirect } from '../app/features/auth/access.ts'
import { countdown, personalSchedule } from '../app/features/teacher-portal/utils/personalSchedule.ts'

test('personal access requires a linked profile and grants no editor access', () => {
  const path = '/my-sessions'
  assert.deepEqual(accessRedirect(path, 'guest'), { path: '/login', query: { redirect: path } })
  for (const role of ['viewer', 'editor', 'local']) assert.equal(accessRedirect(path, role), '/')
  for (const role of ['viewer', 'editor']) {
    assert.equal(accessRedirect(path, role, undefined, true), undefined)
    assert.equal(accessRedirect('/login', role, path, true), path)
  }
  assert.equal(accessRedirect('/dashboard/teachers', 'viewer', undefined, true), '/')
  assert.equal(accessRedirect('/dashboard/teachers', 'editor', undefined, true), undefined)
})

test('teacher day includes live overnight lessons and excludes unrelated, demo and ended sessions', () => {
  const zone = { iana_name: null, utc_offset_minutes: 180 }
  const now = Date.parse('2027-01-01T21:15:00Z')
  const lesson = (id, start, end) => ({
    id, teacherId: 'a', startsAt: new Date(now + start * 60000).toISOString(),
    endsAt: new Date(now + end * 60000).toISOString(), link: 'https://example.com/room',
  })
  const rows = [
    lesson('tomorrow', 1440, 1500), lesson('later', 60, 90),
    { ...lesson('other', 1, 10), teacherId: 'b' },
    { ...lesson('demo', 1, 10), demo: true },
    lesson('ended', -60, 0), lesson('ongoing', -30, 10),
    { ...lesson('next', 15, 45), link: 'javascript:invalid' },
  ]
  const { current, upcoming, next } = personalSchedule(rows, 'a', zone, now)
  assert.deepEqual(current.map(row => row.id), ['ongoing', 'next', 'later'])
  assert.equal(current[0].live, true)
  assert.equal(current[0].url, 'https://example.com/room')
  assert.equal(current[0].from.date, '2027-01-01')
  assert.equal(current[0].until.date, '2027-01-02')
  assert.equal(next.id, 'next')
  assert.equal(next.url, '')
  assert.equal(countdown(next.start, now), '15 د')
  assert.deepEqual(upcoming.map(row => row.id), ['tomorrow'])
})
