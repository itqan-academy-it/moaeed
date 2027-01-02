import webpush from 'npm:web-push@3.6.7'
import { createClient } from 'npm:@supabase/supabase-js@2'
import { handleTeacherReminders } from './reminders.js'

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
})

const vapidDetails = {
  subject: Deno.env.get('VAPID_SUBJECT')?.trim() ?? '',
  publicKey: Deno.env.get('VAPID_PUBLIC_KEY')?.trim() ?? '',
  privateKey: Deno.env.get('VAPID_PRIVATE_KEY')?.trim() ?? '',
}

function configurePush() {
  try {
    webpush.setVapidDetails(vapidDetails.subject, vapidDetails.publicKey, vapidDetails.privateKey)
  } catch {
    console.warn('Web Push is disabled until the VAPID settings are valid')
    return undefined
  }
  return {
    claim: async () => {
      const { data, error } = await db.rpc('claim_teacher_delivery', { p_push: true })
      if (error) throw error
      return data
    },
    expire: async (attemptId: string) => {
      const { error } = await db.rpc('expire_teacher_push', { p_attempt_id: attemptId })
      if (error) throw error
    },
    prepare: (subscription: { endpoint: string, keys: { p256dh: string, auth: string } }, payload: string, ttl: number) =>
      webpush.generateRequestDetails(subscription, payload, { TTL: ttl, urgency: 'high', vapidDetails }),
  }
}

const push = configurePush()
Deno.serve(request => handleTeacherReminders(request, {
  push,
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
