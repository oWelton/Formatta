import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'logo.png', 'mascot.png', 'icon-192.png', 'icon-512.png', 'fonts/*.ttf'],
      manifest: {
        name: 'Formatta — Trabalhos Acadêmicos ABNT',
        short_name: 'Formatta',
        description:
          'Gere relatórios e trabalhos acadêmicos rigorosamente formatados nas normas ABNT, 100% offline no celular.',
        theme_color: '#FFF9FB',
        background_color: '#FFF9FB',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        lang: 'pt-BR',
        icons: [
          {
            src: 'icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: 'icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: 'favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
        ],
      },
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        globPatterns: ['**/*.{js,mjs,css,html,ico,png,svg,ttf,woff2}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/pdfmake')) {
            return 'pdfmake';
          }
          if (id.includes('node_modules/pptxgenjs')) {
            return 'pptxgenjs';
          }
          if (id.includes('node_modules/docx')) {
            return 'docx';
          }
        },
      },
    },
  },
});
