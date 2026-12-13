import fs from 'node:fs'
import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const CESIUM_BUILD_DIR = path.resolve('node_modules/cesium/Build/Cesium')
const CESIUM_STATIC_DIRS = ['Assets', 'ThirdParty', 'Widgets', 'Workers']

function cesiumStaticAssets() {
  const mimeTypes: Record<string, string> = {
    '.js': 'application/javascript',
    '.mjs': 'application/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.wasm': 'application/wasm',
    '.glsl': 'text/plain',
    '.xml': 'application/xml',
  }

  return {
    name: 'cesium-static-assets',
    configureServer(server: { middlewares: { use: (prefix: string, fn: (req: any, res: any, next: () => void) => void) => void } }) {
      server.middlewares.use('/cesium', (req, res, next) => {
        const reqPath = decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\/+/, '')
        const filePath = path.join(CESIUM_BUILD_DIR, reqPath)
        if (filePath.startsWith(CESIUM_BUILD_DIR) && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
          const ext = path.extname(filePath).toLowerCase()
          res.setHeader('Content-Type', mimeTypes[ext] || 'application/octet-stream')
          fs.createReadStream(filePath).pipe(res)
          return
        }
        next()
      })
    },
    writeBundle(options: { dir?: string }) {
      const outDir = options.dir ? path.resolve(options.dir, 'cesium') : path.resolve('dist/cesium')
      for (const dirName of CESIUM_STATIC_DIRS) {
        const src = path.join(CESIUM_BUILD_DIR, dirName)
        const dest = path.join(outDir, dirName)
        if (fs.existsSync(src)) {
          fs.cpSync(src, dest, { recursive: true, force: true })
        }
      }
    },
  }
}

export default defineConfig({
  define: {
    CESIUM_BASE_URL: JSON.stringify('/cesium'),
  },
  plugins: [react(), tailwindcss(), cesiumStaticAssets()],
  server: {
    watch: {
      ignored: [/\.zip$/i, /\.pdf$/i, /[\\/]uploads[\\/]/],
    },
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
      },
    },
  },
  preview: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'gsap-vendor': ['gsap', 'gsap/all'],
          'icons-vendor': ['lucide-react'],
          'gis-maplibre': ['maplibre-gl', '@turf/turf'],
        },
      },
    },
  },
})
