import { existsSync, readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { createAppleSplashScreens, minimal2023Preset } from '@vite-pwa/assets-generator/config'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/  ·  https://vite-pwa-org.netlify.app/
// GitHub Pages отдаёт сайт из подпапки: https://long-and-beautiful-life.github.io/baker-calc/
// start_url, scope и navigateFallback плагин PWA берёт из base сам.

/** Фон исходной картинки public/icon.png — им же заливаем заставки iOS */
const ICON_BG = '#9E3D18'
/**
 * Самоподписанный сертификат для `npm run lan` (см. .cert/, в git не попадает).
 * navigator.share с файлами работает только по HTTPS. Нет файлов (CI) — обычный http.
 */
const lanHttps =
  existsSync('.cert/key.pem') && existsSync('.cert/cert.pem')
    ? { key: readFileSync('.cert/key.pem'), cert: readFileSync('.cert/cert.pem') }
    : undefined

export default defineConfig({
  base: '/baker-calc/',
  plugins: [
    react(),
    VitePWA({
      // Пользователь сам решает, когда обновиться (см. src/app/UpdateToast.tsx),
      // чтобы не перезагрузить страницу посреди ввода рецепта.
      registerType: 'prompt',
      // Иконки, заставки iOS и <link> в index.html генерируются из одной картинки при сборке
      pwaAssets: {
        image: 'public/icon.png',
        // Исходник обязан лежать в public/: генератор кладёт иконки рядом с ним.
        // icon.png — 1024², фон во всю площадь, буханка уже в безопасной зоне.
        // Без отступов генератора, иначе iOS и maskable получают белую рамку.
        preset: {
          ...minimal2023Preset,
          transparent: { ...minimal2023Preset.transparent, padding: 0 },
          maskable: { ...minimal2023Preset.maskable, padding: 0 },
          apple: { ...minimal2023Preset.apple, padding: 0 },
          // Заставка при запуске: буханка по центру на том же фоне, под все iPhone и iPad
          appleSplashScreens: createAppleSplashScreens({
            padding: 0.4,
            resizeOptions: { background: ICON_BG, fit: 'contain' },
            // Своё имя без «light-/dark-»: стандартное у плагина расходится — файлы
            // пишутся без «light-», а <link> в index.html ссылаются с ним (404 на iOS)
            name: (landscape, size) =>
              `apple-splash-${landscape ? 'landscape' : 'portrait'}-${size.width}x${size.height}.png`,
          }),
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
        // Заставки iOS забирает сама при установке на экран «Домой» — в офлайн-кэш не нужны
        globIgnores: ['**/apple-splash-*', 'icon.png'],
      },
      devOptions: {
        // Включите, чтобы проверить SW в `npm run dev`
        enabled: false,
      },
    }),
  ],
  preview: { https: lanHttps },
  test: {
    environment: 'node',
  },
})
