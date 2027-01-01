import { createConnection, connectionKey } from '../services/supabase.ts'

export default defineNuxtPlugin(({ vueApp }) => {
  const { supabaseUrl, supabasePublishableKey } = useRuntimeConfig().public
  vueApp.provide(connectionKey, createConnection(supabaseUrl, supabasePublishableKey))
})
