export default defineNuxtConfig({
  compatibilityDate: '2026-07-01',
  ssr: false,
  modules: ['@nuxt/ui'],
  ui: {
    colorMode: false,
    fonts: false,
  },
  css: ['~/assets/css/main.css', '~~/src/style.css'],
  app: {
    head: {
      htmlAttrs: { lang: 'ar', dir: 'rtl' },
      title: 'أكاديمية إتقان | جدول حلقات القرآن للرجال',
      meta: [
        { name: 'theme-color', content: '#153a30' },
        { name: 'description', content: 'الجدول الأسبوعي لحلقات القرآن الكريم للرجال في أكاديمية إتقان' },
      ],
      link: [{ rel: 'icon', type: 'image/png', sizes: '192x192', href: '/itqan-logo.png' }],
    },
  },
  // Keep the existing client modules working during the incremental migration.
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
    define: {
      'import.meta.env.SUPABASE_URL': JSON.stringify(process.env.SUPABASE_URL ?? ''),
      'import.meta.env.SUPABASE_PUBLISHABLE_KEY': JSON.stringify(process.env.SUPABASE_PUBLISHABLE_KEY ?? ''),
      'import.meta.env.TELEGRAM_BOT_USERNAME': JSON.stringify(process.env.TELEGRAM_BOT_USERNAME ?? ''),
    },
  },
})
