import { generateKeyPairSync } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'

const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
const { x, y, d } = privateKey.export({ format: 'jwk' })
const publicKey = Buffer.concat([Buffer.from([4]), Buffer.from(x, 'base64url'), Buffer.from(y, 'base64url')])
mkdirSync('.data', { recursive: true })
writeFileSync('.data/vapid.env', `VAPID_PUBLIC_KEY=${publicKey.toString('base64url')}\nVAPID_PRIVATE_KEY=${d}\n`,
  { flag: 'wx', mode: 0o600 })
console.log('Saved VAPID keys in .data/vapid.env. Only VAPID_PUBLIC_KEY belongs in the frontend environment.')
