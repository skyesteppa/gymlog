import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// Op GitHub Pages draait de app in een submap (bv. /gym/). De workflow geeft die via BASE_PATH door.
const base = process.env.BASE_PATH ?? '/'

export default defineConfig({
  base,
  build: { chunkSizeWarningLimit: 1200 },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png', 'icon.svg'],
      manifest: {
        name: 'Gymlog',
        short_name: 'Gymlog',
        description: 'Persoonlijk trainingslogboek',
        lang: 'nl-BE',
        theme_color: '#e11d48',
        background_color: '#f2f3f8',
        display: 'standalone',
        orientation: 'portrait',
        start_url: base,
        scope: base,
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2,webp}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        // Meldingen ontvangen (zie public/push-sw.js)
        importScripts: ['push-sw.js'],
      },
    }),
  ],
})
