import assert from 'node:assert/strict'
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { buildWorker } from '../scripts/build-pwa.mjs'

test('installation icons match their declared PNG sizes', async () => {
  const manifest = JSON.parse(await readFile('public/manifest.webmanifest', 'utf8'))
  for (const icon of manifest.icons) {
    const png = await readFile('public' + icon.src)
    assert.equal(icon.sizes, png.readUInt32BE(16) + 'x' + png.readUInt32BE(20))
  }
})

test('the generated worker serves only the app shell and versioned assets', async t => {
  const root = await mkdtemp(join(tmpdir(), 'itqan-shell-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  await mkdir(join(root, '_nuxt'))
  for (const file of ['manifest.webmanifest', 'itqan-logo.png', 'itqan-512.png']) {
    await copyFile(join('public', file), join(root, file))
  }
  await writeFile(join(root, 'index.html'), 'shell')
  await writeFile(join(root, '_nuxt/app.js'), 'v1')
  await writeFile(join(root, '_nuxt/users.json'), 'private')
  await buildWorker(root)
  const source = await readFile(join(root, 'sw.js'), 'utf8')
  const events = {}
  const origin = 'https://app.example'
  runInNewContext(source, {
    self: { location: { origin }, addEventListener: (name, handler) => { events[name] = handler } },
    URL, caches: { open: async () => ({ match: path => path }) },
  })
  function serve(path, mode = 'cors', method = 'GET', headers = {}) {
    let result
    const request = { url: new URL(path, origin).href, mode, method, headers: new Headers(headers) }
    events.fetch({ request, respondWith: response => { result = response } })
    return result
  }
  for (const path of ['/', '/dashboard', '/dashboard/rooms/', '/dashboard/settings', '/dashboard/teachers']) {
    assert.equal(await serve(path, 'navigate'), '/index.html')
  }
  assert.equal(serve('/unknown', 'navigate'), undefined)
  assert.equal(await serve('/login?redirect=/dashboard', 'navigate'), '/index.html')
  assert.equal(await serve('/_nuxt/app.js'), '/_nuxt/app.js')
  assert.equal(serve('/_nuxt/users.json'), undefined)
  assert.equal(serve('https://project.supabase.co/rest/v1/sessions'), undefined)
  assert.equal(serve('/rest/v1/sessions'), undefined)
  assert.equal(serve('/_nuxt/app.js', 'cors', 'POST'), undefined)
  assert.equal(serve('/_nuxt/app.js', 'cors', 'GET', { authorization: 'Bearer test' }), undefined)
  await writeFile(join(root, '_nuxt/app.js'), 'v2')
  await buildWorker(root)
  assert.notEqual(await readFile(join(root, 'sw.js'), 'utf8'), source)
})
