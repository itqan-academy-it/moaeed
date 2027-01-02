import assert from 'node:assert/strict'
import test from 'node:test'
import { prepareEmailReturn, resumeInvitation } from '../app/features/teacher-invitations/services/emailReturn.ts'

test('email redirects omit the invitation and support same-tab and new-tab returns', async t => {
  const storage = new Map()
  globalThis.location = new URL('https://app.example/invite')
  globalThis.sessionStorage = {
    getItem: key => storage.get(key),
    setItem: (key, value) => storage.set(key, value),
    removeItem: key => storage.delete(key),
  }
  t.after(() => {
    delete globalThis.location
    delete globalThis.sessionStorage
  })
  const code = 'a'.repeat(64)
  const pending = prepareEmailReturn(code)
  t.after(pending.close)
  const redirect = new URL(pending.url)
  assert.equal(redirect.pathname, '/invite')
  assert.ok(!redirect.href.includes(code))
  const id = redirect.searchParams.get('resume')
  assert.equal(await resumeInvitation('bad-id'), undefined)
  assert.equal(await resumeInvitation(id), code)
  assert.equal(storage.size, 0)
  // With no stored value a new tab must ask the still-open original tab.
  assert.equal(await resumeInvitation(id), code)
})
