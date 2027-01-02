import { stopPushOnSignOut } from '../../notifications/services/push.ts'
import { onMounted, onUnmounted, ref } from 'vue'
import type { AuthSession, AuthUser } from '@supabase/supabase-js'
import type { DatabaseClient } from '../../../services/supabase.ts'

export function useAuth(client: DatabaseClient | null, onAccountChange: () => void) {
  const user = ref<AuthUser | null>(null)
  const authReady = ref(false)
  const authBusy = ref(false)
  const authError = ref('')
  let subscription: { unsubscribe(): void } | undefined

  function authChanged(_event: string, session: AuthSession | null) {
    const account = session?.user ?? null
    if (authReady.value && account?.id === user.value?.id) return
    authReady.value = true
    user.value = account
    onAccountChange()
  }

  onMounted(() => {
    subscription = client?.auth.onAuthStateChange(authChanged).data.subscription
  })
  onUnmounted(() => subscription?.unsubscribe())

  async function authenticate(request: () => Promise<{ error: unknown }>, message: string) {
    if (authBusy.value) return false
    authBusy.value = true
    authError.value = ''
    try {
      const { error } = await request()
      if (error) throw error
      return true
    } catch {
      authError.value = message
      return false
    } finally {
      authBusy.value = false
    }
  }

  function signIn(email: string, password: string) {
    if (!client) return false
    return authenticate(() => client.auth.signInWithPassword({ email, password }), 'تعذّر تسجيل الدخول. تحقق من بياناتك وحاول مرة أخرى.')
  }

  function requestEmailCode(email: string, shouldCreateUser: boolean) {
    if (!client) return false
    return authenticate(() => client.auth.signInWithOtp({ email, options: { shouldCreateUser } }),
      'تعذّر إرسال الرمز. تحقق من البريد الإلكتروني وحاول لاحقًا.')
  }

  function verifyEmailCode(email: string, token: string) {
    if (!client) return false
    return authenticate(() => client.auth.verifyOtp({ email, token, type: 'email' }),
      'الرمز غير صحيح أو منتهي الصلاحية. تحقق منه أو اطلب رمزًا جديدًا.')
  }

  function signOut() {
    if (!client) return false
    return authenticate(async () => {
      await stopPushOnSignOut(client).catch(() => {})
      return client.auth.signOut({ scope: 'local' })
    }, 'تعذّر تسجيل الخروج. حاول مرة أخرى.')
  }

  return { user, authReady, authBusy, authError, signIn, signOut, requestEmailCode, verifyEmailCode }
}
