import { result, type DatabaseClient } from '../../../services/supabase.ts'

export function readTeacherReminderSettings(client: DatabaseClient) {
  return result(client.from('teacher_reminder_settings').select('lead_minutes').single())
}

export function saveTeacherReminderLead(client: DatabaseClient, leadMinutes: number) {
  return result(client.from('teacher_reminder_settings').update({ lead_minutes: leadMinutes })
    .eq('singleton', true).select('lead_minutes').single())
}
