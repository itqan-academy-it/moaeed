import { dashboardRoutes } from '#shared/utils/appRoutes.js'

export type Access = 'pending' | 'local' | 'guest' | 'viewer' | 'editor' | 'unavailable'

const dashboardPages = dashboardRoutes.map(route => route.to)
const localPages = dashboardRoutes.filter(route => route.local).map(route => route.to)

export function accessRedirect(path: string, access: Access, redirect?: unknown, linkedTeacher = false) {
  const normalized = path.toLowerCase().replace(/\/$/, '')
  const page = normalized === '/dashboard' ? '/dashboard/rooms' : normalized
  if (access === 'pending') return
  if (page === '/my-sessions') {
    if (access === 'guest') return { path: '/login', query: { redirect: page } }
    return linkedTeacher && (access === 'viewer' || access === 'editor') ? undefined : '/'
  }
  if (page === '/login') {
    if (access === 'guest') return
    if (linkedTeacher && (access === 'viewer' || (access === 'editor' && redirect === '/my-sessions'))) {
      return '/my-sessions'
    }
    if (access === 'editor' && typeof redirect === 'string' && dashboardPages.includes(redirect)) return redirect
    return '/'
  }
  if (!page.startsWith('/dashboard')) return
  if (access === 'editor' || (access === 'local' && localPages.includes(page))) return
  if (access === 'guest') return { path: '/login', query: { redirect: page } }
  return '/'
}
