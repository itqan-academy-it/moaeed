import { inject } from 'vue'
import { connectionKey, type Connection, type DatabaseClient } from '../services/supabase.ts'

export function useSupabase(): Connection {
  const connection = inject(connectionKey)
  if (!connection) throw new Error('The Supabase client plugin is missing')
  return connection
}

export function useCloudClient(): DatabaseClient {
  const { client } = useSupabase()
  if (!client) throw new Error('This feature requires a configured Supabase client')
  return client
}
