import { result, supabase } from '../../shared/supabase.js'

export function saveTimeZone({ id, label, offsetMinutes, ianaName }) {
  const table = supabase.from('time_zones')
  const fields = { label, utc_offset_minutes: offsetMinutes, iana_name: ianaName }
  const request = id ? table.update(fields).eq('id', id) : table.insert(fields)
  return result(request.select('id').single())
}

export function deleteTimeZone(id) {
  return result(supabase.from('time_zones').delete().eq('id', id).select('id').single())
}
