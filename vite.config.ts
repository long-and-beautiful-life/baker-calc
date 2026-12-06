import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/  ·  https://vite-pwa-org.netlify.app/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // Пользователь сам решает, когда обновиться (см. src/app/UpdateToast.tsx),
      // чтобы не перезагрузить страницу посреди ввода рецепта.
      registerType: 'prompt',
      // Иконки и <link> в index.html генерируются из одного SVG при сборке
      pwaAssets: {
        image: 'public/icon.svg',
        preset: 'minimal-2023',
        overrideManifestIcons: true,
      },
      manifest: {
        name: 'Моя пекарня — калькулятор себестоимости',
        short_name: 'Моя пекарня',
        description: 'Себестоимость и цена изделий домашней пекарни',
        lang: 'ru',
        theme_color: '#FBF1E4',
        background_color: '#FBF1E4',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        navigateFallback: '/index.html',
      },
      devOptions: {
        // Включите, чтобы проверить SW в `npm run dev`
        enabled: false,
      },
    }),
  ],
  test: {
    environment: 'node',
  },
})
