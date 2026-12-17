import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  css: ['~/assets/css/main.css'],
  vite: {
    plugins: [tailwindcss()],
  },
  app: {
    head: {
      htmlAttrs: {
        lang: 'en',
        class: 'scroll-smooth scheme-dark motion-reduce:scroll-auto',
      },
      bodyAttrs: {
        class: 'min-h-screen font-sans leading-[normal] text-text',
      },
      title: 'Backtesting',
      meta: [
        {
          name: 'description',
          content: 'Test your trading strategy against historical prices before you trade.',
        },
      ],
      link: [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Inter:opsz,wght@14..32,400..600&display=swap',
        },
      ],
    },
  },
})
