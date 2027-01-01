import { ref, watch } from 'vue'

const viewerModals = ['details', 'sign-in', 'share-day']

export function isEditing(kind) {
  return Boolean(kind && !viewerModals.includes(kind))
}

export function useDialogs(modal, state, canManageTeachers) {
  const { canEdit, user, saving, authError, writeError } = state
  const selectedId = ref(null)
  const day = ref(null)
  const slot = ref(null)

  function allowed(kind) {
    if (kind === 'share-day') return Boolean(user.value)
    if (kind === 'teachers' || kind === 'settings') return canManageTeachers.value
    return canEdit.value || viewerModals.includes(kind)
  }

  function openModal(kind) {
    if (saving.value || !allowed(kind)) return
    if (kind === 'sign-in') authError.value = ''
    writeError.value = ''
    modal.value = kind
  }

  function openSessionModal(session, kind = 'details') {
    if (saving.value || !allowed(kind)) return
    selectedId.value = session.id
    openModal(kind)
  }

  function openForm(session = null, timing = {}) {
    if (saving.value || !canEdit.value) return
    selectedId.value = session?.id ?? null
    slot.value = timing
    openModal('form')
  }

  function openDay(kind, target) {
    if (saving.value || !allowed(kind)) return
    day.value = target
    openModal(kind)
  }

  function reset() {
    modal.value = null
    selectedId.value = null
    day.value = null
    slot.value = null
  }

  function closeModal() {
    if (!saving.value) reset()
  }

  watch([canEdit, user, canManageTeachers], () => {
    if (modal.value && !allowed(modal.value)) reset()
  })

  return { modal, selectedId, day, slot, openModal, openSessionModal, openForm, openDay, closeModal }
}
