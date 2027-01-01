import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { parseEnv } from 'node:util'

const file = existsSync('.env') ? parseEnv(readFileSync('.env', 'utf8')) : {}
const url = process.env.NUXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL
  ?? file.NUXT_PUBLIC_SUPABASE_URL ?? file.SUPABASE_URL
const project = url?.trim().match(/^https:\/\/([a-z0-9]{20})\.supabase\.co\/?$/)?.[1]
if (!project) throw new Error('Set SUPABASE_URL to the hosted project URL before generating types.')

// Multiple checkouts can share CLI state. Always target the project used by this app.
const output = execFileSync(process.execPath, [
  process.env.npm_execpath, 'exec', '--yes', '--package=supabase@3.8.0', '--',
  'supabase', 'gen', 'types', 'typescript', '--remote=' + project, '--schema', 'public',
], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })

if (!output.includes('export type Database') || !output.includes('get_schedule:')) {
  throw new Error('Unexpected schema. The existing types were left untouched.')
}
writeFileSync('shared/types/database.types.ts', output.trimEnd() + '\n')
