import { dashboardRoutes } from '#shared/utils/appRoutes.js'

export type Access = 'pending' | 'local' | 'guest' | 'viewer' | 'editor' | 'unavailable'

const dashboardPages = dashboardRoutes.map(route => route.to)
const localPages = dashboardRoutes.filter(route => route.local).map(route => route.to)

export function accessRedirect(path: string, access: Access, redirect?: unknown) {
  const page = path.toLowerCase().replace(/\/$/, '')
  if (access === 'pending') return
  if (page === '/login') {
    if (access === 'guest') return
    if (access === 'editor' && typeof redirect === 'string' && dashboardPages.includes(redirect)) return redirect
    return '/'
  }
  if (!page.startsWith('/dashboard')) return
  if (access === 'editor' || (access === 'local' && localPages.includes(page))) return
  if (access === 'guest') return { path: '/login', query: { redirect: page } }
  return '/'
}
