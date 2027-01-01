import { createClient } from '@supabase/supabase-js'

const url = import.meta.env?.SUPABASE_URL?.trim()
const key = import.meta.env?.SUPABASE_PUBLISHABLE_KEY?.trim()

export const cloudConfigured = Boolean(url || key)
export const supabase = connect()

function connect() {
  if (!url || !key) return null
  try {
    return createClient(url, key)
  } catch {
    return null
  }
}

export async function result(request) {
  const { data, error } = await request
  if (error) throw error
  return data
}

// Each query must use a stable, unique sort order across pages.
export async function readPages(query, pageSize = 500) {
  const rows = []
  for (let offset = 0; ; offset += pageSize) {
    const page = await result(query().range(offset, offset + pageSize - 1))
    rows.push(...page)
    if (page.length < pageSize) return rows
  }
}
