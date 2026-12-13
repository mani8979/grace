import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createExpressApp, attachUnifiedErrorHandler } from './app.js';
import { assertProductionRuntimeConfig, env } from './config/env.js';
import { connectDatabase } from './config/db.js';

const app = createExpressApp({ mountSpaFallback: true });

// Local standalone runtime: serve Cesium static assets, local dev /uploads, and built dist/
if (!env.isVercel) {
  const cesiumRoot = path.resolve(process.cwd(), 'node_modules/cesium/Build/Cesium');
  if (fs.existsSync(cesiumRoot)) {
    app.use('/cesium', express.static(cesiumRoot, { maxAge: env.isProd ? '7d' : 0, index: false }));
  }

  if (env.mediaProvider === 'local') {
    const uploadsRoot = path.resolve(process.cwd(), 'uploads');
    fs.mkdirSync(path.join(uploadsRoot, 'media'), { recursive: true });
    app.use(
      '/uploads',
      express.static(uploadsRoot, {
        maxAge: env.isProd ? '7d' : 0,
        index: false,
      })
    );
  }

  const distPath = path.resolve(process.cwd(), 'dist');
  if (env.isProd && fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }
}

attachUnifiedErrorHandler(app);

const isDirectExecution =
  typeof process.argv[1] === 'string' &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectExecution && !env.isVercel) {
  (async () => {
    try {
      assertProductionRuntimeConfig();
      await connectDatabase();
      app.listen(env.port, () => {
        console.log(`[API] Grace SRK server listening cleanly on http://127.0.0.1:${env.port}`);
      });
    } catch (err) {
      console.error('[Startup Failed] Could not initialize server:', err);
      process.exit(1);
    }
  })();
}

export default app;
