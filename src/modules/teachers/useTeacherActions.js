import { useRuntimeConfig } from '#app'
import { errorCode, useCloudClient } from '../../shared/supabase.ts'
import { computed, nextTick, ref } from 'vue'
import { clearTeacherTelegram, deleteTeacher, issueTeacherInvite, saveTeacher } from './api.ts'

export function useTeacherActions(props, editor, saving) {
  const client = useCloudClient()
  const botName = useRuntimeConfig().public.telegramBotUsername.trim().replace(/^@/, '')
  const botConfigured = /^[A-Za-z0-9_]{5,32}$/.test(botName)
  const addedId = ref(null)
  const moreId = ref(null)
  const confirmation = ref(null)
  const invite = ref(null)
  const inviteField = ref(null)
  const nameError = ref('')
  const error = ref('')
  const notice = ref('')
  const busy = computed(() => props.loading || saving.value)

  async function change(action, failureMessage, scheduleChanged = false) {
    if (busy.value) return
    saving.value = true
    error.value = ''
    notice.value = ''
    try {
      await action()
      await props.reload(scheduleChanged)
      return true
    } catch (failure) {
      const code = errorCode(failure)
      if (code === '23505' && editor.value) nameError.value = 'يوجد معلّم بهذا الاسم بالفعل.'
      else if (code === '23503') {
        error.value = 'تغيّرت المناطق الزمنية. اختر توقيتًا متاحًا.'
        await props.reload(true)
      } else if (code === '42501') error.value = 'هذا الحساب لا يملك صلاحية إدارة المعلّمين.'
      else error.value = failureMessage
    } finally {
      saving.value = false
    }
  }

  async function persistTeacher(fields) {
    return change(async () => {
      const teacher = await saveTeacher(client, fields)
      if (!fields.id) addedId.value = teacher.id
    }, 'تعذّر حفظ بيانات المعلّم. حاول مرة أخرى.', Boolean(fields.id))
  }

  function createInvite(teacher) {
    return change(async () => {
      const { code, expires_at: expiresAt } = await issueTeacherInvite(client, teacher.id)
      invite.value = { teacherId: teacher.id, url: `https://t.me/${botName}?start=${code}`, expiresAt }
      confirmation.value = null
      moreId.value = null
      await nextTick()
      inviteField.value?.focus()
      inviteField.value?.select()
    }, 'تعذّر إنشاء الدعوة. حدّث القائمة للتحقّق من حالة الربط وحاول مرة أخرى.')
  }

  function confirmChange(teacher, mode) {
    confirmation.value = { teacherId: teacher.id, mode }
    error.value = ''
    notice.value = ''
    moreId.value = null
  }

  function applyConfirmation(teacher) {
    const remove = confirmation.value?.mode === 'delete'
    return change(async () => {
      if (remove) {
        await deleteTeacher(client, teacher.id)
      } else {
        await clearTeacherTelegram(client, teacher.id)
      }
      if (invite.value?.teacherId === teacher.id) invite.value = null
      confirmation.value = null
      notice.value = remove ? 'تم حذف المعلّم.' : 'تم إلغاء ربط تيليجرام والدعوة.'
    }, remove ? 'تعذّر حذف المعلّم.' : 'تعذّر إلغاء الربط أو الدعوة.', remove)
  }

  return {
    botConfigured, addedId, moreId, confirmation, invite, inviteField, nameError, error, notice, busy,
    persistTeacher, createInvite, confirmChange, applyConfirmation,
  }
}
