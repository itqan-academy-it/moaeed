import type { DatabaseClient } from '~/services/supabase'
import type { Teacher } from '#shared/types/schedule'

export type TeacherProfile = Pick<Teacher, 'id' | 'name' | 'time_zone'>

export async function readTeacherProfile(client: DatabaseClient, userId: string): Promise<TeacherProfile | null> {
  // Editors can read the entire directory, so always filter by the current Auth ID.
  const { data, error } = await client.from('teachers')
    .select('id,name,time_zone').eq('user_id', userId).maybeSingle()
  if (error) throw error
  return data
}
