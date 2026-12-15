import devServer from "@hono/vite-dev-server"
import path from "path"
import fs from "node:fs"
const __dirname = import.meta.dirname
import react from "@vitejs/plugin-react"
import { defineConfig, type Plugin } from "vite"
import { inspectAttr } from 'kimi-plugin-inspect-react'
import { VitePWA } from "vite-plugin-pwa"

// `emptyOutDir: false` below keeps stale hashed assets from breaking builds on the
// mounted output filesystem, but stale chunks then accumulate in dist/public/assets
// and get picked up by the PWA precache manifest. Remove only the disposable parts
// (hashed JS/CSS chunks and old Workbox runtime bundles) before each build; copied
// public files such as PDF.js cmaps are intentionally left untouched.
function cleanStaleBuildOutput(): Plugin {
  return {
    name: "clean-stale-build-output",
    apply: "build",
    buildStart() {
      const publicDir = path.resolve(__dirname, "dist/public")
      try {
        fs.rmSync(path.join(publicDir, "assets"), { recursive: true, force: true })
        if (fs.existsSync(publicDir)) {
          for (const entry of fs.readdirSync(publicDir)) {
            if (/^workbox-.*\.js$/.test(entry)) fs.rmSync(path.join(publicDir, entry), { force: true })
          }
        }
      } catch (error) {
        // A mounted output filesystem may refuse recursive deletes. Never turn
        // cache cleanup into a failed build; the app still runs, only the PWA
        // precache may retain a few stale entries.
        this.warn(`无法清理旧构建产物：${error instanceof Error ? error.message : String(error)}`)
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    {
      name: "kimi-preview-host",
      config(config) {
        const hosts = config.server?.allowedHosts;
        if (hosts === true || hosts?.includes("3000.proxy.internal")) return;
        return { server: { allowedHosts: ["3000.proxy.internal"] } };
      },
    },
    devServer({ entry: "api/boot.ts", exclude: [/^\/(?!api\/).*$/] }),
    inspectAttr(),
    react(),
    cleanStaleBuildOutput(),
    VitePWA({
      registerType: "prompt",
      includeAssets: ["icons/icon-192.png", "icons/icon-512.png", "offline.html"],
      manifest: {
        name: "知学培训系统",
        short_name: "知学",
        description: "培训班管理与 PDF 课件在线学习",
        theme_color: "#0064e6",
        background_color: "#f7f9fc",
        display: "standalone",
        start_url: "/classes",
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any maskable" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" },
        ],
      },
      workbox: {
        navigateFallback: null,
        // Guide screenshots and downloadable practice files are online-only, so
        // only the app shell (JS/CSS plus the icons in includeAssets) is precached.
        globPatterns: ["**/*.{js,css,ico}"],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.mode === "navigate",
            handler: "NetworkFirst",
            options: {
              cacheName: "pages",
              networkTimeoutSeconds: 4,
              precacheFallback: { fallbackURL: "/offline.html" },
            },
          },
        ],
      },
    }),
  ],
  server: {
    port: 3000,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "@contracts": path.resolve(__dirname, "./contracts"),
      "@db": path.resolve(__dirname, "./db"),
      "db": path.resolve(__dirname, "./db"),
    },
  },
  envDir: path.resolve(__dirname),
  build: {
    outDir: path.resolve(__dirname, "dist/public"),
    // The mounted output filesystem cannot reliably rmdir PDF.js cmap directories,
    // so keep Vite's automatic emptyOutDir off and let cleanStaleBuildOutput()
    // remove only the disposable hashed chunks before each build.
    emptyOutDir: false,
  },
});
