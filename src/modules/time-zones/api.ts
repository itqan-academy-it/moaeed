import { result, type DatabaseClient } from '../../shared/supabase.ts'

type TimeZoneInput = {
  id?: string
  label: string
  offsetMinutes: number
  ianaName: string | null
}

export function saveTimeZone(client: DatabaseClient, { id, label, offsetMinutes, ianaName }: TimeZoneInput) {
  const table = client.from('time_zones')
  const fields = { label, utc_offset_minutes: offsetMinutes, iana_name: ianaName }
  const request = id ? table.update(fields).eq('id', id) : table.insert(fields)
  return result(request.select('id').single())
}

export function deleteTimeZone(client: DatabaseClient, id: string) {
  return result(client.from('time_zones').delete().eq('id', id).select('id').single())
}
