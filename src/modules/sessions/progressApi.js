import { readPages, result, supabase } from '../../shared/supabase.js'

export async function readSessionProgress() {
  const rows = await readPages(() => supabase.from('session_progress')
    .select('session_id,completed,notes,revision').order('session_id'))
  return new Map(rows.map(({ session_id, ...entry }) => [session_id, entry]))
}

export async function writeSessionProgress({ id, revision }, { completed, notes }) {
  const table = supabase.from('session_progress')
  // A reset must never discard a note saved by another editor since the dialog opened.
  const query = revision
    ? table.update({ completed, notes, revision: revision + 1 }).eq('session_id', id).eq('revision', revision)
    : table.insert({ session_id: id, completed, notes })
  const { error } = await query.select('session_id').single()
  if (error?.code === '23505' || error?.code === 'PGRST116') {
    throw Object.assign(new Error('Session progress changed'), { code: 'PROGRESS_CHANGED' })
  }
  if (error) throw error
}
