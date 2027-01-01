import { readPages, result, supabase } from '../../shared/supabase.js'

const teacherFields = 'id,name,time_zone,alerts_enabled,telegram_linked_at,telegram_invite_expires_at'

export function readTeachers() {
  return readPages(() => supabase.from('teachers').select(teacherFields).order('name').order('id'))
}

export function saveTeacher({ id, name, timeZone, alertsEnabled }) {
  const table = supabase.from('teachers')
  const fields = { name, time_zone: timeZone, alerts_enabled: alertsEnabled }
  const request = id ? table.update(fields).eq('id', id) : table.insert(fields)
  return result(request.select(teacherFields).single())
}

export function deleteTeacher(id) {
  return result(supabase.from('teachers').delete().eq('id', id).select('id').single())
}

export function issueTeacherInvite(id) {
  return result(supabase.rpc('issue_teacher_telegram_invite', { p_teacher_id: id }))
}

export function clearTeacherTelegram(id) {
  return result(supabase.rpc('clear_teacher_telegram', { p_teacher_id: id }))
}
