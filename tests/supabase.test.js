import assert from 'node:assert/strict'
import test from 'node:test'
import { createRenderer, h } from 'vue'
import { connectionKey, createConnection } from '../app/services/supabase.ts'
import { readSchedule } from '../app/features/schedule/services/api.ts'
import { useSchedule } from '../app/features/schedule/composables/useSchedule.ts'
import { writeSessionProgress } from '../app/features/sessions/services/progressApi.ts'

function publicSchedule() {
  return {
    rooms: [{ id: 'r', name: 'Room' }],
    time_zones: [{ id: 'z', label: 'UTC', iana_name: null, utc_offset_minutes: 0 }],
    sessions: [{
      id: 'one', title: 'Lesson', teacher: 'Teacher', teacher_id: null, coordinator: '',
      starts_at: '2027-01-01T09:00:00Z', ends_at: '2027-01-01T10:00:00Z',
      room_id: 'r', meeting_url: 'https://example.org/', color: 'sage', demo: false,
    }],
  }
}

test('only an entirely empty configuration allows local editing', () => {
  assert.deepEqual(createConnection(' ', ''), {
    client: null, cloudConfigured: false, configurationError: false,
  })
  for (const [url, key] of [['', 'key'], ['https://example.org', ''], ['invalid', 'key']]) {
    assert.deepEqual(createConnection(url, key), {
      client: null, cloudConfigured: true, configurationError: true,
    })
  }
})

test('the schedule service maps public rows and rejects malformed JSONB', async () => {
  const payload = publicSchedule()
  const client = { rpc: () => ({ data: payload, error: null }) }
  const schedule = await readSchedule(client)
  assert.equal(schedule.sessions[0].room, 'Room')
  assert.equal(schedule.roomIds.get('Room'), 'r')
  payload.sessions[0].starts_at = 'invalid'
  await assert.rejects(readSchedule(client), /Invalid schedule rows/)
  delete payload.time_zones
  await assert.rejects(readSchedule(client), { code: 'UTC_MIGRATION' })
})

test('progress updates check the revision and report conflicts without overwriting notes', async () => {
  const filters = []
  const table = {
    update(fields) { assert.equal(fields.revision, 4); return this },
    eq(column, value) { filters.push([column, value]); return this },
    select() { return this },
    single() { return { error: { code: 'PGRST116' } } },
  }
  const client = { from: () => table }
  await assert.rejects(
    writeSessionProgress(client, { id: 'one', revision: 3 }, { completed: false, notes: '' }),
    { code: 'PROGRESS_CHANGED' },
  )
  assert.deepEqual(filters, [['session_id', 'one'], ['revision', 3]])
})

test('sign-out clears private progress immediately and ignores stale member requests', async t => {
  const previousWindow = globalThis.window
  globalThis.window = { setTimeout, setInterval, clearInterval, addEventListener() {}, removeEventListener() {} }
  t.after(() => {
    if (previousWindow === undefined) delete globalThis.window
    else globalThis.window = previousWindow
  })

  let authChanged
  let unsubscribed = false
  let progressReads = 0
  const pending = Promise.withResolvers()
  const started = Promise.withResolvers()
  const client = {
    auth: {
      onAuthStateChange(callback) {
        authChanged = callback
        return { data: { subscription: { unsubscribe() { unsubscribed = true } } } }
      },
    },
    rpc(name) {
      return { data: name === 'get_schedule' ? publicSchedule() : true, error: null }
    },
    from(name) {
      assert.equal(name, 'session_progress')
      return {
        select() { return this },
        order() { return this },
        range() {
          if (++progressReads === 1) return { data: [{ session_id: 'one', notes: 'Private' }] }
          started.resolve()
          return pending.promise
        },
      }
    },
  }

  // Mount the real composables with Vue lifecycle hooks and no browser dependencies.
  const renderer = createRenderer({ createElement: () => ({}), insert() {}, remove() {} })
  let state
  const app = renderer.createApp({
    setup() {
      state = useSchedule(new Date(), () => false)
      return () => h('div')
    },
  })
  app.provide(connectionKey, { client, cloudConfigured: true, configurationError: false })
  app.mount({})
  t.after(() => { if (!unsubscribed) app.unmount() })
  authChanged('SIGNED_IN', { user: { id: 'editor' } })
  await state.refresh()
  assert.equal(state.canEdit.value, true)
  assert.equal(state.schedule.value.sessions[0].notes, 'Private')

  const staleRefresh = state.refresh()
  await started.promise
  authChanged('SIGNED_OUT', null)
  assert.equal(state.canEdit.value, false)
  assert.deepEqual(state.schedule.value.sessions, [])
  await state.refresh()
  pending.resolve({ data: [{ session_id: 'one', notes: 'Stale' }] })
  assert.equal(await staleRefresh, false)
  assert.equal(state.schedule.value.sessions[0].notes, undefined)
  assert.equal(progressReads, 2)
  app.unmount()
  assert.equal(unsubscribed, true)
})
