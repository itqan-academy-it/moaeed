import { accessRedirect } from '~/features/auth/access'

export default defineNuxtRouteMiddleware((to) => {
  const target = accessRedirect(to.path, useAccess().value, to.query.redirect, useTeacherAccess().value)
  if (target) return navigateTo(target, { replace: true })
})
