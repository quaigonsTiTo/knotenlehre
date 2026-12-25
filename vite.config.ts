import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Die App liegt auf GitHub Pages in einem Unterordner
  base: '/knotenlehre/',
  build: { chunkSizeWarningLimit: 800 },
  plugins: [
    VitePWA({
      registerType: 'prompt',
      injectRegister: null,
      manifest: {
        name: 'Knotenlehre',
        short_name: 'Knoten',
        description: 'Knoten lernen für den Segeltörn: ansehen, mitmachen, frei üben.',
        lang: 'de',
        display: 'standalone',
        background_color: '#0b2f4f',
        theme_color: '#0b2f4f',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{html,js,css,woff2,png,txt,mp3}'],
        maximumFileSizeToCacheInBytes: 4_000_000,
      },
    }),
  ],
  test: { include: ['tests/*.test.ts'], env: { TZ: 'Europe/Berlin' } },
});
