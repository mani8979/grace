import type { IncomingMessage, ServerResponse } from 'node:http';
import app from '../server/app.js';

/**
 * Vercel Serverless Function entrypoint wrapping the unified Express backend.
 * Normalizes /api/index?__vercel_api_path=... rewrites cleanly back to /api/<path>
 * while leaving native /api/<path> URLs intact.
 */
export default function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.url) {
    try {
      const parsed = new URL(req.url, 'http://localhost');
      const rewrittenSubpath = parsed.searchParams.get('__vercel_api_path');
      if (rewrittenSubpath !== null) {
        parsed.searchParams.delete('__vercel_api_path');
        const cleaned = rewrittenSubpath.replace(/^\/+/, '');
        const qs = parsed.searchParams.toString();
        req.url = `/api${cleaned ? `/${cleaned}` : ''}${qs ? `?${qs}` : ''}`;
      } else if (parsed.pathname === '/api/index') {
        const qs = parsed.searchParams.toString();
        req.url = `/api${qs ? `?${qs}` : ''}`;
      }
    } catch {
      // Fall through with original req.url if URL parsing fails
    }
  }

  return app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
}
