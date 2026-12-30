import { createClient } from 'npm:@supabase/supabase-js@2'
import { handleTeacherReminders } from './reminders.js'

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
})

Deno.serve(request => handleTeacherReminders(request, {
  secret: Deno.env.get('TELEGRAM_REMINDER_CRON_SECRET') ?? Deno.env.get('TELEGRAM_CRON_SECRET'),
  token: Deno.env.get('TELEGRAM_BOT_TOKEN'),
  webhookUrl: new URL('/functions/v1/teacher-telegram', Deno.env.get('SUPABASE_URL')!).href,
  claim: async () => {
    const { data, error } = await db.rpc('claim_teacher_reminder')
    if (error) throw error
    return data
  },
  finish: async (attemptId: string, status: string, retrySeconds: number) => {
    const { error } = await db.rpc('finish_teacher_reminder', {
      p_attempt_id: attemptId, p_status: status, p_retry_seconds: retrySeconds,
    })
    if (error) throw error
  },
}))
