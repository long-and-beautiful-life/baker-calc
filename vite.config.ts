import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { minimal2023Preset } from '@vite-pwa/assets-generator/config'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/  ·  https://vite-pwa-org.netlify.app/
// GitHub Pages отдаёт сайт из подпапки: https://long-and-beautiful-life.github.io/baker-calc/
// start_url, scope и navigateFallback плагин PWA берёт из base сам.
export default defineConfig({
  base: '/baker-calc/',
  plugins: [
    react(),
    VitePWA({
      // Пользователь сам решает, когда обновиться (см. src/app/UpdateToast.tsx),
      // чтобы не перезагрузить страницу посреди ввода рецепта.
      registerType: 'prompt',
      // Иконки и <link> в index.html генерируются из одного SVG при сборке
      pwaAssets: {
        image: 'public/icon.svg',
        // icon.svg — квадрат во всю площадь, круассан уже в безопасной зоне.
        // Без отступов генератора, иначе iOS и maskable получают белую рамку.
        preset: {
          ...minimal2023Preset,
          transparent: { ...minimal2023Preset.transparent, padding: 0 },
          maskable: { ...minimal2023Preset.maskable, padding: 0 },
          apple: { ...minimal2023Preset.apple, padding: 0 },
        },
        overrideManifestIcons: true,
      },
      manifest: {
        name: 'Хлебушек — калькулятор себестоимости',
        short_name: 'Хлебушек',
        description: 'Себестоимость и цена изделий домашней пекарни',
        lang: 'ru',
        theme_color: '#FBF1E4',
        background_color: '#FBF1E4',
        display: 'standalone',
        orientation: 'any',
        categories: ['food', 'business', 'productivity'],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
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
