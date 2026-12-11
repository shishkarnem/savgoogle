import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import path from "path";

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      VitePWA({
        registerType: "autoUpdate",
        includeAssets: [
          "favicon.ico",
          "icon.svg",
          "apple-touch-icon.png",
          "yandex-tableau.json",
          "browserconfig.xml",
          "icons/**/*.png",
          "icons/**/*.jpg",
        ],
        manifest: {
          id: "/",
          name: "SAV AI — Платформа ИИ-агентов",
          short_name: "SAV AI",
          description:
            "Интеллектуальные ИИ-продавцы, калькулятор окупаемости и комплексная автоматизация бизнеса.",
          theme_color: "#0c0806",
          background_color: "#0c0806",
          display: "standalone",
          orientation: "any",
          lang: "ru",
          start_url: "/",
          scope: "/",
          icons: [
            {
              src: "/icons/pwa/pwa-192x192.png",
              sizes: "192x192",
              type: "image/png",
              purpose: "any",
            },
            {
              src: "/icons/pwa/pwa-512x512.png",
              sizes: "512x512",
              type: "image/png",
              purpose: "any",
            },
            {
              src: "/icons/pwa/pwa-maskable-192x192.png",
              sizes: "192x192",
              type: "image/png",
              purpose: "maskable",
            },
            {
              src: "/icons/pwa/pwa-maskable-512x512.png",
              sizes: "512x512",
              type: "image/png",
              purpose: "maskable",
            },
          ],
          shortcuts: [
            {
              name: "Калькулятор окупаемости",
              short_name: "Калькулятор",
              url: "/calculator",
              icons: [{ src: "/icons/pwa/pwa-192x192.png", sizes: "192x192", type: "image/png" }],
            },
            {
              name: "ИИ-Маркетплейс",
              short_name: "Маркетплейс",
              url: "/marketplace",
              icons: [{ src: "/icons/pwa/pwa-192x192.png", sizes: "192x192", type: "image/png" }],
            },
            {
              name: "Подбор ИИ-эксперта",
              short_name: "Эксперты",
              url: "/experts",
              icons: [{ src: "/icons/pwa/pwa-192x192.png", sizes: "192x192", type: "image/png" }],
            },
          ],
        },
        workbox: {
          maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
          globPatterns: ["**/*.{js,css,ico,svg,woff,woff2}"],
          navigateFallback: null,
          cleanupOutdatedCaches: true,
          runtimeCaching: [
            {
              urlPattern: ({ request }) => request.mode === "navigate",
              handler: "NetworkFirst",
              options: {
                cacheName: "sav-pages-cache",
                networkTimeoutSeconds: 4,
                expiration: {
                  maxEntries: 20,
                  maxAgeSeconds: 60 * 60 * 24,
                },
                cacheableResponse: {
                  statuses: [200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: "CacheFirst",
              options: {
                cacheName: "google-fonts-cache",
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: "CacheFirst",
              options: {
                cacheName: "gstatic-fonts-cache",
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /\/(?:icons|assets)\/.*\.(?:png|jpg|jpeg|webp|svg|ico)$/i,
              handler: "StaleWhileRevalidate",
              options: {
                cacheName: "sav-local-images-cache",
                expiration: {
                  maxEntries: 60,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
              },
            },
            {
              urlPattern: /^\/api\/.*/i,
              handler: "NetworkOnly",
            },
          ],
        },
        devOptions: {
          enabled: process.env.ENABLE_HMR === "true",
          type: "module",
        },
      }),
    ],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    server: {
      host: "0.0.0.0",
      port: 3000,
      hmr:
        process.env.ENABLE_HMR === "true"
          ? {
              protocol: process.env.HMR_PROTOCOL || "ws",
              clientPort: process.env.HMR_CLIENT_PORT
                ? parseInt(process.env.HMR_CLIENT_PORT, 10)
                : undefined,
            }
          : false,
      watch:
        process.env.DISABLE_HMR === "true" || process.env.DISABLE_HMR === "1"
          ? null
          : {},
    },
    build: {
      target: "es2020",
      sourcemap: false,
      chunkSizeWarningLimit: 1200,
      rollupOptions: {
        output: {
          manualChunks: {
            vendor: ["react", "react-dom", "react-router-dom"],
            motion: ["framer-motion"],
            pdf: ["jspdf", "html2canvas"],
            markdown: ["react-markdown", "remark-gfm"],
          },
        },
      },
    },
    preview: {
      host: "0.0.0.0",
      port: 3000,
    },
  };
});

