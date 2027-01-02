// The email carries an opaque correlation ID. The invitation stays in the
// original browser tab, including when the email opens a second tab.
const storageKey = 'itqan:pending-teacher-invite'
const lifetime = 60 * 60 * 1000
const validId = /^[a-f0-9-]{36}$/
export const validInvite = /^[a-f0-9]{64}$/

function channel(id: string) {
  try {
    return new BroadcastChannel(storageKey + ':' + id)
  } catch {
    return null
  }
}

export function prepareEmailReturn(code: string) {
  const id = crypto.randomUUID()
  const expires = Date.now() + lifetime
  const sender = channel(id)
  if (sender) {
    sender.onmessage = event => {
      if (event.data === 'resume' && Date.now() < expires) sender.postMessage(code)
    }
  }
  try {
    sessionStorage.setItem(storageKey, JSON.stringify({ id, code, expires }))
  } catch { /* An open tab can still answer over BroadcastChannel. */ }

  function close() {
    sender?.close()
    clearTimeout(timer)
    try {
      if (JSON.parse(sessionStorage.getItem(storageKey) || 'null')?.id === id) {
        sessionStorage.removeItem(storageKey)
      }
    } catch { /* Storage may be disabled. */ }
  }

  const timer = setTimeout(close, lifetime)
  return { url: new URL('/invite?resume=' + id, location.origin).href, close }
}

export async function resumeInvitation(id: string): Promise<string | undefined> {
  if (!validId.test(id)) return
  try {
    const pending = JSON.parse(sessionStorage.getItem(storageKey) || 'null')
    if (pending?.id === id && pending.expires > Date.now() && validInvite.test(pending.code)) {
      sessionStorage.removeItem(storageKey)
      return pending.code
    }
  } catch { /* Use the original tab instead. */ }

  const receiver = channel(id)
  if (!receiver) return
  return new Promise(resolve => {
    function finish(code?: string) {
      clearTimeout(timer)
      receiver!.close()
      resolve(code)
    }
    const timer = setTimeout(finish, 1800)
    receiver.onmessage = event => {
      if (typeof event.data === 'string' && validInvite.test(event.data)) finish(event.data)
    }
    receiver.postMessage('resume')
  })
}
