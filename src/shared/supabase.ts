import { createClient, type PostgrestSingleResponse, type SupabaseClient } from '@supabase/supabase-js'
import { inject, type InjectionKey } from 'vue'
import type { Database } from './database.types.ts'

export type DatabaseClient = SupabaseClient<Database>

type Connection = {
  client: DatabaseClient | null
  cloudConfigured: boolean
  configurationError: boolean
}

export const connectionKey: InjectionKey<Connection> = Symbol('Supabase connection')

export function createConnection(url: string, key: string): Connection {
  url = url.trim()
  key = key.trim()
  const cloudConfigured = Boolean(url || key)
  if (url && key) {
    try {
      return { client: createClient<Database>(url, key), cloudConfigured, configurationError: false }
    } catch {
      // Invalid cloud configuration must never switch users to local editing.
    }
  }
  return { client: null, cloudConfigured, configurationError: cloudConfigured }
}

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

export function errorCode(error: unknown): string | undefined {
  if (typeof error === 'object' && error && 'code' in error && typeof error.code === 'string') {
    return error.code
  }
}

export async function result<T>(request: PromiseLike<PostgrestSingleResponse<T>>): Promise<T> {
  const response = await request
  if (response.error) throw response.error
  return response.data
}

// Each query must use a stable, unique sort order across pages.
export async function readPages<T>(
  query: () => { range(start: number, end: number): PromiseLike<PostgrestSingleResponse<T[]>> },
  pageSize = 500,
): Promise<T[]> {
  const rows: T[] = []
  for (let offset = 0; ; offset += pageSize) {
    const page = await result(query().range(offset, offset + pageSize - 1))
    rows.push(...page)
    if (page.length < pageSize) return rows
  }
}
