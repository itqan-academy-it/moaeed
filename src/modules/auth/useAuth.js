import { onMounted, onUnmounted, ref } from 'vue'
import { supabase } from '../../shared/supabase.js'

export function useAuth(onAccountChange) {
  const user = ref(null)
  const authReady = ref(false)
  const authBusy = ref(false)
  const authError = ref('')
  let subscription

  function authChanged(_event, session) {
    const account = session?.user ?? null
    if (authReady.value && account?.id === user.value?.id) return
    authReady.value = true
    user.value = account
    onAccountChange()
  }

  onMounted(() => {
    subscription = supabase?.auth.onAuthStateChange(authChanged).data.subscription
  })
  onUnmounted(() => subscription?.unsubscribe())

  async function authenticate(request, message) {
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

  function signIn(email, password) {
    return authenticate(() => supabase.auth.signInWithPassword({ email, password }), 'تعذّر تسجيل الدخول. تحقق من بياناتك وحاول مرة أخرى.')
  }

  function signOut() {
    return authenticate(() => supabase.auth.signOut({ scope: 'local' }), 'تعذّر تسجيل الخروج. حاول مرة أخرى.')
  }

  return { user, authReady, authBusy, authError, signIn, signOut }
}
