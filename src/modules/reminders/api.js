import { result, supabase } from '../../shared/supabase.js'

export function readTeacherReminderSettings() {
  return result(supabase.from('teacher_reminder_settings').select('lead_minutes').single())
}

export function saveTeacherReminderLead(leadMinutes) {
  return result(supabase.from('teacher_reminder_settings').update({ lead_minutes: leadMinutes })
    .eq('singleton', true).select('lead_minutes').single())
}
