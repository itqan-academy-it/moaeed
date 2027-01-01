// Shared by the client router and the static service worker generator.
export const dashboardRoutes = [
  { to: '/dashboard', label: 'الرئيسية', local: true },
  { to: '/dashboard/rooms', label: 'الغرف', local: true },
  { to: '/dashboard/teachers', label: 'المعلّمون', local: false },
  { to: '/dashboard/settings', label: 'الإعدادات', local: false },
]

export const shellPaths = ['/', '/login', ...dashboardRoutes.map(route => route.to)]
