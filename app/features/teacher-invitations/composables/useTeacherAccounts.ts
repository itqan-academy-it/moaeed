import { useCloudClient } from '~/composables/useSupabase'
import { readTeacherAccounts } from '../services/api'

type Account = Awaited<ReturnType<typeof readTeacherAccounts>>[number]

export function useTeacherAccounts(teachers: () => { id: string }[]) {
  const client = useCloudClient()
  const accounts = shallowRef(new Map<string, Account>())
  const unavailable = ref(false)
  const now = ref(Date.now())
  const timer = window.setInterval(() => { now.value = Date.now() }, 30_000)
  onScopeDispose(() => window.clearInterval(timer))
  let revision = 0

  async function refreshAccounts() {
    const request = ++revision
    try {
      const rows = await readTeacherAccounts(client)
      if (request !== revision) return
      accounts.value = new Map(rows.map(row => [row.id, row]))
      unavailable.value = false
      now.value = Date.now()
    } catch {
      if (request !== revision) return
      accounts.value = new Map()
      unavailable.value = true
    }
  }

  watch(teachers, rows => {
    if (rows.length) void refreshAccounts()
    else {
      revision++
      accounts.value = new Map()
    }
  }, { immediate: true })

  function status(id: string) {
    const account = accounts.value.get(id)
    if (!account) return
    if (account.account_linked_at) return 'linked'
    const invitation = account.teacher_invitations[0]
    if (!invitation) return 'none'
    return Date.parse(invitation.expires_at) > now.value ? 'pending' : 'expired'
  }

  return { accounts, unavailable, status, refreshAccounts }
}
