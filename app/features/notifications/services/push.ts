import { result, type DatabaseClient } from '../../../services/supabase.ts'

export async function registerPush(client: DatabaseClient, subscription: PushSubscription) {
  const keys = subscription.toJSON().keys
  if (!keys?.auth || !keys.p256dh) throw new Error('Missing subscription keys')
  return result(client.rpc('register_teacher_push', {
    p_endpoint: subscription.endpoint,
    p_auth: keys.auth,
    p_p256dh: keys.p256dh,
    p_device_name: navigator.platform || 'Browser',
  }))
}

export async function removePush(client: DatabaseClient, subscription: PushSubscription) {
  await result(client.rpc('remove_teacher_push', { p_endpoint: subscription.endpoint }))
  await subscription.unsubscribe()
}

export async function stopPushOnSignOut(client: DatabaseClient) {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return
  const registration = await navigator.serviceWorker.getRegistration()
  const subscription = await registration?.pushManager.getSubscription()
  if (!subscription) return
  // Stop browser delivery even when the account has expired or the database is offline.
  await subscription.unsubscribe()
  await result(client.rpc('remove_teacher_push', { p_endpoint: subscription.endpoint }))
}
