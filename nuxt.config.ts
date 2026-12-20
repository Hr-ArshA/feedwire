import tailwindcss from '@tailwindcss/vite';

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },

  css: ['~/assets/css/main.css'],

  vite: {
    plugins: [tailwindcss()],
  },

  runtimeConfig: {
    databaseUrl:
      process.env.NUXT_DATABASE_URL ??
      process.env.DATABASE_URL ??
      'postgres://feedwire:feedwire@localhost:5433/feedwire',
    redisUrl:
      process.env.NUXT_REDIS_URL ??
      process.env.REDIS_URL ??
      'redis://localhost:6380',
    publicFeedUrl:
      process.env.NUXT_PUBLIC_FEED_URL ??
      process.env.PUBLIC_FEED_URL ??
      'https://news.ycombinator.com/rss',
    adminEmails: process.env.NUXT_ADMIN_EMAILS ?? process.env.ADMIN_EMAILS ?? '',
    schedulerEnabled:
      (process.env.NUXT_SCHEDULER_ENABLED ?? process.env.SCHEDULER_ENABLED) !== 'false',
    // Web Push. When unset, a VAPID key pair is generated once and stored in
    // app_settings so subscriptions survive restarts.
    vapidPublicKey: process.env.NUXT_VAPID_PUBLIC_KEY ?? process.env.VAPID_PUBLIC_KEY ?? '',
    vapidPrivateKey: process.env.NUXT_VAPID_PRIVATE_KEY ?? process.env.VAPID_PRIVATE_KEY ?? '',
    vapidSubject: process.env.NUXT_VAPID_SUBJECT ?? process.env.VAPID_SUBJECT ?? '',
    // When set, /api/metrics requires `Authorization: Bearer <token>`.
    metricsToken: process.env.NUXT_METRICS_TOKEN ?? process.env.METRICS_TOKEN ?? '',
    // Password reset delivery: with no mail provider bundled, the link is
    // logged server-side. Set RESET_WEBHOOK_URL to POST it to any mail service,
    // and RESET_LINK_IN_RESPONSE=true to hand it back to the browser (dev only).
    resetWebhookUrl:
      process.env.NUXT_RESET_WEBHOOK_URL ?? process.env.RESET_WEBHOOK_URL ?? '',
    resetLinkInResponse:
      (process.env.NUXT_RESET_LINK_IN_RESPONSE ?? process.env.RESET_LINK_IN_RESPONSE) ===
      'true',
    public: {
      siteUrl: (
        process.env.NUXT_PUBLIC_SITE_URL ??
        process.env.PUBLIC_SITE_URL ??
        'http://localhost:3000'
      ).replace(/\/+$/, ''),
    },
  },

  app: {
    head: {
      htmlAttrs: { lang: 'en' },
      title: 'Feedwire',
      meta: [
        { charset: 'utf-8' },
        {
          name: 'viewport',
          content: 'width=device-width, initial-scale=1, viewport-fit=cover',
        },
        { name: 'color-scheme', content: 'dark light' },
        { name: 'theme-color', content: '#b4460f' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-title', content: 'Feedwire' },
        { name: 'mobile-web-app-capable', content: 'yes' },
        { name: 'robots', content: 'index,follow' },
        {
          name: 'description',
          content:
            'Feedwire is a fast, bilingual RSS reader for Hacker News and any feed you follow — semantic search, offline reading and one-click Persian translation.',
        },
        { property: 'og:site_name', content: 'Feedwire' },
        { property: 'og:type', content: 'website' },
        {
          property: 'og:title',
          content: 'Feedwire · Hacker News and your own feeds',
        },
        {
          property: 'og:description',
          content:
            'Read Hacker News and your own RSS feeds in one clean, bilingual reader.',
        },
        { name: 'twitter:card', content: 'summary_large_image' },
      ],
      link: [
        { rel: 'manifest', href: '/manifest.webmanifest' },
        { rel: 'apple-touch-icon', href: '/icon.svg' },
        {
          rel: 'icon',
          href: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%23b4460f'/%3E%3Cpath d='M10 22a2 2 0 1 1 0-4 2 2 0 0 1 0 4Zm-3-8v3a7 7 0 0 1 7 7h3a10 10 0 0 0-10-10Zm0-6v3a13 13 0 0 1 13 13h3A16 16 0 0 0 7 8Z' fill='%23fff'/%3E%3C/svg%3E",
        },
      ],
      script: [
        {
          innerHTML:
            "(function(){try{var p=JSON.parse(localStorage.getItem('fw:appearance')||'{}');var r=document.documentElement;var t=p.theme||'system';var d=t==='dark'||(t==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);r.classList.toggle('dark',d);var accents=['orange','blue','emerald','violet','rose'];var accent=p.accent||'orange';accents.forEach(function(a){r.classList.toggle('app-accent-'+a,a===accent)});var fonts=['sans','serif','mono'];var font=p.font||'sans';fonts.forEach(function(f){r.classList.toggle('app-font-'+f,f===font)});var sizes=['sm','md','lg'];var size=p.size||'md';sizes.forEach(function(s){r.classList.toggle('app-size-'+s,s===size)})}catch(e){}})();",
        },
      ],
    },
  },

  nitro: {
    experimental: { websocket: false },
  },
});
