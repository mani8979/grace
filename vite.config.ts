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

export default defineConfig(({ command }) => {
  const isBuild = command === 'build';
  if (isBuild) {
    process.env.NODE_ENV = 'production';
  }
  return {
    define: {
      CESIUM_BASE_URL: JSON.stringify('/cesium'),
      ...(isBuild ? { 'process.env.NODE_ENV': JSON.stringify('production') } : {}),
    },
    ...(isBuild ? { esbuild: { jsxDev: false, legalComments: 'external' as const } } : {}),
    plugins: [
      {
        name: 'force-prod-react-build',
        enforce: 'pre' as const,
        configResolved(resolvedConfig) {
          if (isBuild) {
            process.env.NODE_ENV = 'production';
            (resolvedConfig as { isProduction: boolean }).isProduction = true;
            if (resolvedConfig.esbuild) {
              (resolvedConfig.esbuild as { jsxDev?: boolean }).jsxDev = false;
            }
          }
        },
      },
      react(),
      tailwindcss(),
      cesiumStaticAssets(),
    ],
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
      modulePreload: {
        resolveDependencies: (_filename, deps) =>
          deps.filter(
            (dep) =>
              !dep.includes('gis-cesium') &&
              !dep.includes('gis-maplibre') &&
              !dep.includes('gis-turf') &&
              !dep.includes('CesiumGlobe') &&
              !dep.includes('MapLibreMap') &&
              !dep.includes('HomeEarthViewport') &&
              !dep.includes('VenturePlotExplorer') &&
              !dep.includes('maplibre-gl-worker') &&
              !dep.includes('pdf-viewer')
          ),
      },
      rollupOptions: {
        output: {
          manualChunks(id) {
            const normalized = id.replace(/\\/g, '/');
            if (normalized.includes('vite/preload-helper') || normalized.includes('commonjsHelpers')) {
              return 'react-vendor';
            }
            if (normalized.includes('/node_modules/pdfjs-dist/')) return 'pdf-viewer';
            if (normalized.includes('/node_modules/cesium/')) return 'gis-cesium';
            if (normalized.includes('/node_modules/maplibre-gl/')) return 'gis-maplibre';
            if (
              normalized.includes('/node_modules/@turf/') ||
              normalized.includes('/node_modules/jsts/')
            ) {
              return 'gis-turf';
            }
            if (
              normalized.includes('/node_modules/lenis/') ||
              normalized.includes('/node_modules/gsap/ScrollTrigger')
            ) {
              return 'gsap-scroll';
            }
            if (normalized.includes('/node_modules/gsap/')) {
              return 'gsap-vendor';
            }
            if (normalized.includes('/node_modules/lucide-react/')) return 'icons-vendor';
            if (
              normalized.includes('/node_modules/react/') ||
              normalized.includes('/node_modules/react-dom/') ||
              normalized.includes('/node_modules/react-router-dom/') ||
              normalized.includes('/node_modules/scheduler/')
            ) {
              return 'react-vendor';
            }
          },
        },
      },
    },
  };
})
