import { readFileSync } from 'node:fs';
import preact from '@preact/preset-vite';
import type { Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

const paket = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version: string;
};

// GitHub Pages erlaubt keine eigenen Header, deshalb als Meta-Tag und nur im fertigen Build.
// blob: ist für die Übungsbilder aus dem privaten Paket.
const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' blob:",
  "connect-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

function cspEinsetzen(): Plugin {
  return {
    name: 'csp-einsetzen',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP },
        injectTo: 'head-prepend',
      },
    ],
  };
}

export default defineConfig({
  // Relativ, damit die App unter jeder Adresse läuft (GitHub Pages nutzt einen Unterordner).
  base: './',
  define: { __APP_VERSION__: JSON.stringify(paket.version) },
  plugins: [
    preact(),
    cspEinsetzen(),
    VitePWA({
      // „prompt“: Eine neue Version wird nie von selbst geladen.
      registerType: 'prompt',
      injectRegister: null,
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'] },
      manifest: {
        name: 'Trainings-App',
        short_name: 'Training',
        description: 'Trainingslog, offline nutzbar',
        lang: 'de',
        display: 'standalone',
        orientation: 'portrait',
        start_url: './',
        scope: './',
        // Android färbt damit den Streifen unter der Leiste. Eine zweite Farbe für dunkel gibt es nicht.
        background_color: '#ffffff',
        theme_color: '#ffffff',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: {
    setupFiles: ['src/daten/test-datenbank.ts'],
    include: ['src/**/*.test.ts', 'skripte/**/*.test.ts'],
    env: { TZ: 'Europe/Berlin' },
  },
});
