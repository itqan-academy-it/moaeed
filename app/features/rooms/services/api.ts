import { result, type DatabaseClient } from '../../../services/supabase.ts'

export function createRoom(client: DatabaseClient, name: string) {
  return result(client.from('rooms').insert({ name }))
}

export function changeRoom(client: DatabaseClient, id: string, name: string) {
  const table = client.from('rooms')
  const request = name ? table.update({ name }) : table.delete()
  return result(request.eq('id', id).select('id').single())
}
