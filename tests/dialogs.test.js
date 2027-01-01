import assert from 'node:assert/strict'
import test from 'node:test'
import { nextTick, ref } from 'vue'
import { isEditing, useDialogs } from '../src/modules/schedule/useDialogs.js'

function setup() {
  const state = {
    user: ref(null), canEdit: ref(false), saving: ref(false),
    authError: ref(''), writeError: ref(''),
  }
  const canManageTeachers = ref(false)
  const dialogs = useDialogs(ref(null), state, canManageTeachers)
  return { state, canManageTeachers, dialogs }
}

test('guests can view session details without opening editor or sharing workflows', () => {
  const { dialogs } = setup()
  dialogs.openSessionModal({ id: 'a' })
  dialogs.openForm()
  dialogs.openSessionModal({ id: 'b' }, 'repeat')
  dialogs.openDay('share-day', { key: '2027-01-01' })
  assert.equal(dialogs.modal.value, 'details')
  assert.equal(dialogs.selectedId.value, 'a')
  assert.equal(dialogs.day.value, null)
  assert.equal(isEditing(dialogs.modal.value), false)
})

test('saving blocks dismissal and navigation until the form finishes', () => {
  const { state, dialogs } = setup()
  state.canEdit.value = true
  dialogs.openForm(null, { date: '2027-01-01', start: '09:00' })
  assert.equal(isEditing(dialogs.modal.value), true)
  state.saving.value = true
  dialogs.closeModal()
  dialogs.openModal('details')
  assert.equal(dialogs.modal.value, 'form')
  assert.equal(dialogs.slot.value.start, '09:00')
  state.saving.value = false
  dialogs.closeModal()
  assert.equal(dialogs.slot.value, null)
  assert.equal(dialogs.modal.value, null)
})

test('losing edit access clears the selected session even during a save', async () => {
  const { state, dialogs } = setup()
  state.canEdit.value = true
  dialogs.openForm({ id: 'a' })
  await nextTick()
  state.saving.value = true
  state.canEdit.value = false
  await nextTick()
  assert.equal(dialogs.modal.value, null)
  assert.equal(dialogs.selectedId.value, null)
})

test('sharing closes on sign-out and local editors cannot open cloud settings', async () => {
  const { state, dialogs } = setup()
  state.user.value = { id: 'viewer' }
  dialogs.openDay('share-day', { key: '2027-01-01' })
  assert.equal(dialogs.modal.value, 'share-day')
  await nextTick()
  state.user.value = null
  await nextTick()
  assert.equal(dialogs.modal.value, null)
  assert.equal(dialogs.day.value, null)
  state.canEdit.value = true
  dialogs.openModal('settings')
  assert.equal(dialogs.modal.value, null)
})
