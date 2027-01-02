import { result, type DatabaseClient } from '~/services/supabase'

export type Channel = 'push' | 'telegram'

export async function readPreferences(client: DatabaseClient, endpoint: string) {
  const [settings, devices] = await Promise.all([
    result(client.rpc('teacher_notification_settings', { p_endpoint: endpoint }).single()),
    result(client.from('push_subscriptions').select('id,device_name,created_at')
      .is('disabled_at', null).order('created_at', { ascending: false })),
  ])
  return { ...settings, devices }
}

export function saveChannel(client: DatabaseClient, channel: Channel, enabled: boolean) {
  return result(client.rpc('set_teacher_notification_channel', { p_channel: channel, p_enabled: enabled }))
}

export function forgetDevice(client: DatabaseClient, id: string) {
  return result(client.rpc('remove_teacher_device', { p_device: id }))
}
