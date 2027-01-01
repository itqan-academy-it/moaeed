import { createHash } from 'node:crypto'
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { shellPaths } from '../shared/utils/appRoutes.js'

export async function buildWorker(root) {
  const template = await readFile(new URL('./service-worker.js', import.meta.url), 'utf8')
  const worker = template.replace('__PAGES__', JSON.stringify(shellPaths))
  const files = await readdir(join(root, '_nuxt'), { recursive: true })
  const assets = [
    '/index.html', '/manifest.webmanifest', '/itqan-logo.png', '/itqan-512.png',
    ...files.map(file => '/_nuxt/' + file.replaceAll('\\', '/'))
      .filter(file => /\.(js|css|woff2|webp)$/.test(file) || /^\/_nuxt\/builds\/meta\/[^/]+\.json$/.test(file)),
  ].sort()
  const hash = createHash('sha256').update(worker)
  for (const path of assets) hash.update(path).update(await readFile(join(root, path)))
  const version = hash.digest('hex').slice(0, 20)
  const source = worker.replace('__VERSION__', version).replace('__ASSETS__', JSON.stringify(assets))
  await writeFile(join(root, 'sw.js'), source)
  return assets
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const assets = await buildWorker('.output/public')
  console.log('Generated service worker for', assets.length, 'static assets')
}
