import { readPages, result, type DatabaseClient } from '../../shared/supabase.ts'

type TeacherInput = {
  id?: string | null
  name: string
  timeZone: string
  alertsEnabled: boolean
}

const teacherFields = 'id,name,time_zone,alerts_enabled,telegram_linked_at,telegram_invite_expires_at'

export function readTeachers(client: DatabaseClient) {
  return readPages(() => client.from('teachers').select(teacherFields).order('name').order('id'))
}

export function saveTeacher(client: DatabaseClient, { id, name, timeZone, alertsEnabled }: TeacherInput) {
  const table = client.from('teachers')
  const fields = { name, time_zone: timeZone, alerts_enabled: alertsEnabled }
  const request = id ? table.update(fields).eq('id', id) : table.insert(fields)
  return result(request.select(teacherFields).single())
}

export function deleteTeacher(client: DatabaseClient, id: string) {
  return result(client.from('teachers').delete().eq('id', id).select('id').single())
}

export async function issueTeacherInvite(client: DatabaseClient, id: string) {
  const invite = await result(client.rpc('issue_teacher_telegram_invite', { p_teacher_id: id }))
  if (!invite || typeof invite !== 'object' || Array.isArray(invite)
    || typeof invite.code !== 'string' || typeof invite.expires_at !== 'string') {
    throw new Error('Invalid teacher invitation')
  }
  return { code: invite.code, expires_at: invite.expires_at }
}

export function clearTeacherTelegram(client: DatabaseClient, id: string) {
  return result(client.rpc('clear_teacher_telegram', { p_teacher_id: id }))
}
