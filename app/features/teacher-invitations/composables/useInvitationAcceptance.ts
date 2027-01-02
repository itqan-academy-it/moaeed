import { prepareEmailReturn, resumeInvitation, validInvite } from '../services/emailReturn'
import { errorCode } from '~/services/supabase'
import { acceptAppInvite, checkAppInvite } from '../services/api'

type Step = 'checking' | 'return' | 'invalid' | 'unavailable' | 'confirm' | 'accepted'

export function useInvitationAcceptance() {
  const { client } = useSupabase()
  const { user, authReady, authBusy, authError, saving, refreshTeacherProfile } = useWorkspace().state
  const route = useRoute()
  const router = useRouter()
  const step = ref<Step>('checking')
  const failure = ref('')
  const code = computed(() => new URLSearchParams(route.hash.slice(1)).get('code') ?? '')
  let revision = 0
  let pending: ReturnType<typeof prepareEmailReturn> | undefined

  function invitationRedirect() {
    pending?.close()
    pending = prepareEmailReturn(code.value)
    return pending.url
  }

  onUnmounted(() => {
    revision++
    pending?.close()
  })

  async function check() {
    const request = ++revision
    failure.value = ''
    if (!client) {
      step.value = 'unavailable'
      return
    }
    const resume = route.query.resume
    if (!code.value && typeof resume === 'string') {
      step.value = 'checking'
      if (!authReady.value) return
      const original = user.value && await resumeInvitation(resume)
      if (request !== revision) return
      if (original) await router.replace({ path: '/invite', hash: '#code=' + original })
      else step.value = 'return'
      return
    }
    if (!validInvite.test(code.value)) {
      step.value = 'invalid'
      return
    }
    step.value = 'checking'
    try {
      const valid = await checkAppInvite(client, code.value)
      if (request === revision) step.value = valid ? 'confirm' : 'invalid'
    } catch {
      if (request === revision) step.value = 'unavailable'
    }
  }

  async function accept() {
    if (!client || !user.value || saving.value || authBusy.value || step.value !== 'confirm') return
    saving.value = true
    failure.value = ''
    try {
      await acceptAppInvite(client, code.value)
      await refreshTeacherProfile()
      pending?.close()
      step.value = 'accepted'
    } catch (error) {
      const reason = errorCode(error)
      if (reason === 'P0001') {
        await check()
        if (step.value === 'confirm') failure.value = 'تحقق من استخدام البريد الإلكتروني المخصّص لهذه الدعوة.'
      } else if (reason === '23505') {
        failure.value = 'هذا الحساب مرتبط بمعلّم آخر. استخدم حسابًا مختلفًا.'
      } else if (reason === '42501') {
        failure.value = 'يجب تأكيد بريدك الإلكتروني قبل قبول الدعوة.'
      } else {
        failure.value = 'تعذّر ربط الحساب. تحقق من اتصالك وحاول مرة أخرى.'
      }
    } finally {
      saving.value = false
    }
    if (step.value === 'accepted') await router.replace({ path: '/invite', hash: '' })
  }

  watch([code, () => route.query.resume, authReady], ([value]) => {
    if (!value && step.value === 'accepted') return
    authError.value = ''
    void check()
  }, { immediate: true })
  watch(user, () => {
    failure.value = ''
    if (step.value === 'accepted') step.value = 'invalid'
  })
  return { step, failure, check, accept, invitationRedirect }
}
