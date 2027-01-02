import { readPages, result, type DatabaseClient } from '~/services/supabase'

export function readTeacherAccounts(client: DatabaseClient) {
  return readPages(() => client.from('teachers')
    .select('id,account_linked_at,teacher_invitations(id,email,expires_at)')
    .is('teacher_invitations.accepted_at', null)
    .is('teacher_invitations.revoked_at', null)
    .order('id'))
}

export async function issueAppInvite(client: DatabaseClient, teacherId: string, email: string) {
  const data = await result(client.rpc('issue_teacher_app_invite', {
    p_teacher_id: teacherId, p_email: email.trim() || undefined,
  }))
  if (!data || typeof data !== 'object' || Array.isArray(data) ||
    typeof data.id !== 'string' || typeof data.code !== 'string' || typeof data.expires_at !== 'string') {
    throw new Error('Invalid invitation response')
  }
  const link = new URL('/invite', window.location.origin)
  link.hash = new URLSearchParams({ code: data.code }).toString()
  return { id: data.id, url: link.href, expiresAt: data.expires_at }
}

export function revokeAppInvite(client: DatabaseClient, id: string) {
  return result(client.rpc('revoke_teacher_app_invite', { p_invitation_id: id }))
}

export function checkAppInvite(client: DatabaseClient, code: string) {
  return result(client.rpc('teacher_app_invite_available', { p_code: code }))
}

export function acceptAppInvite(client: DatabaseClient, code: string) {
  return result(client.rpc('accept_teacher_app_invite', { p_code: code }))
}
