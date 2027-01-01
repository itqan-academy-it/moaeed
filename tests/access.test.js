import assert from 'node:assert/strict'
import test from 'node:test'
import { accessRedirect } from '../app/features/auth/access.ts'

test('guests return to the requested page only after receiving editor access', () => {
  const path = '/dashboard/teachers'
  const login = accessRedirect(path, 'guest')
  assert.deepEqual(login, { path: '/login', query: { redirect: path } })
  assert.equal(accessRedirect(login.path, 'editor', login.query.redirect), path)
  assert.equal(accessRedirect(login.path, 'viewer', login.query.redirect), '/')
  assert.equal(accessRedirect(login.path, 'editor', '//example.org'), '/')
})

test('local mode only enables the dashboard and rooms', () => {
  assert.equal(accessRedirect('/dashboard', 'local'), undefined)
  assert.equal(accessRedirect('/dashboard/rooms/', 'local'), undefined)
  assert.equal(accessRedirect('/dashboard/teachers', 'local'), '/')
  assert.equal(accessRedirect('/dashboard/settings', 'local'), '/')
  assert.equal(accessRedirect('/login', 'local'), '/')
})

test('the calendar stays public and cloud management requires membership', () => {
  for (const role of ['guest', 'viewer', 'editor', 'local', 'unavailable', 'pending']) {
    assert.equal(accessRedirect('/', role), undefined)
  }
  assert.equal(accessRedirect('/dashboard/settings', 'editor'), undefined)
  assert.equal(accessRedirect('/dashboard', 'viewer'), '/')
  assert.equal(accessRedirect('/dashboard', 'unavailable'), '/')
})
