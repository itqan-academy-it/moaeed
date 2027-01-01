import type { Access } from '~/features/auth/access'

export function useAccess() {
  return useState<Access>('workspace-access', () => 'pending')
}
