import { createClient } from 'npm:@supabase/supabase-js@2'
import { handleTeacherTelegram } from './webhook.js'

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
})

Deno.serve(request => handleTeacherTelegram(request, Deno.env.get('TELEGRAM_TEACHER_WEBHOOK_SECRET'), async (code: string, chatId: number) => {
  const { data, error } = await db.rpc('redeem_teacher_telegram_invite', { p_code: code, p_chat_id: chatId })
  if (error) throw error
  return data
}))
