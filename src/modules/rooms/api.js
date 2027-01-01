import { result, supabase } from '../../shared/supabase.js'

export function createRoom(name) {
  return result(supabase.from('rooms').insert({ name }))
}

export function changeRoom(id, name) {
  const table = supabase.from('rooms')
  const request = name ? table.update({ name }) : table.delete()
  return result(request.eq('id', id).select('id').single())
}
