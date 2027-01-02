import { buildWorker } from './scripts/build-pwa.mjs'

export default defineNuxtConfig({
  compatibilityDate: '2026-07-01',
  ssr: false,
  nitro: {
    hooks: {
      async compiled(nitro) {
        if (nitro.options.dev || !nitro.options.static) return
        const assets = await buildWorker(nitro.options.output.publicDir)
        console.log('Generated service worker for', assets.length, 'static assets')
      },
    },
  },
  modules: ['@nuxt/ui'],
  ui: {
    colorMode: false,
    fonts: false,
  },
  css: ['~/assets/css/main.css', '~/assets/css/schedule.css'],
  app: {
    head: {
      htmlAttrs: { lang: 'ar', dir: 'rtl' },
      title: 'أكاديمية إتقان | جدول حلقات القرآن للرجال',
      meta: [
        { name: 'theme-color', content: '#153a30' },
        { name: 'description', content: 'الجدول الأسبوعي لحلقات القرآن الكريم للرجال في أكاديمية إتقان' },
      ],
      link: [
        { rel: 'manifest', href: '/manifest.webmanifest' },
        { rel: 'apple-touch-icon', href: '/itqan-logo.png' },
        { rel: 'icon', type: 'image/png', sizes: '192x192', href: '/itqan-logo.png' },
      ],
    },
  },
  runtimeConfig: {
    public: {
      supabaseUrl: process.env.SUPABASE_URL ?? '',
      supabasePublishableKey: process.env.SUPABASE_PUBLISHABLE_KEY ?? '',
      vapidPublicKey: process.env.VAPID_PUBLIC_KEY ?? '',
      telegramBotUsername: process.env.TELEGRAM_BOT_USERNAME ?? '',
    },
  },
  vite: {
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [{ name: 'supabase', test: /node_modules[\\/]@supabase[\\/]/ }],
          },
        },
      },
    },
  },
})
