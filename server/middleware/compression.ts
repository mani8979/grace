import type { NextFunction, Request, Response } from 'express';
import zlib from 'node:zlib';

const COMPRESSIBLE_CONTENT_TYPES =
  /^(text\/|application\/(?:json|javascript|xml|svg\+xml|x-javascript))/i;
const SKIP_COMPRESSION_TYPES = /^(image\/|video\/|audio\/|font\/|model\/)/i;

/**
 * Lightweight native Node zlib response compression middleware (Brotli / Gzip)
 * so responses compress reliably on Express/Node without extra dependencies.
 */
export function expressCompression(minBytes = 1024) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (req.method === 'HEAD' || req.method === 'OPTIONS') {
      next();
      return;
    }

    const acceptEncoding = String(req.headers['accept-encoding'] || '').toLowerCase();
    const method: 'br' | 'gzip' | null = acceptEncoding.includes('br')
      ? 'br'
      : acceptEncoding.includes('gzip')
        ? 'gzip'
        : null;

    if (!method) {
      next();
      return;
    }

    // Only compress complete buffered writes via res.json/res.send; leave streaming endpoints untouched.
    const origJson = res.json.bind(res);
    const origSend = res.send.bind(res);

    const tryCompress = (payload: unknown): boolean => {
      if (res.headersSent) return false;
      if (res.getHeader('Content-Encoding') || res.getHeader('content-encoding')) return false;

      const contentType = String(res.getHeader('Content-Type') || '');
      if (contentType && SKIP_COMPRESSION_TYPES.test(contentType)) return false;

      const buf = Buffer.isBuffer(payload)
        ? payload
        : typeof payload === 'string'
          ? Buffer.from(payload, 'utf8')
          : null;

      if (!buf || buf.byteLength < minBytes) return false;
      if (contentType && !COMPRESSIBLE_CONTENT_TYPES.test(contentType)) return false;

      try {
        const compressed =
          method === 'br'
            ? zlib.brotliCompressSync(buf, {
                params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 },
              })
            : zlib.gzipSync(buf, { level: 6 });

        if (compressed.byteLength >= buf.byteLength) return false;

        res.removeHeader('Content-Length');
        res.setHeader('Content-Encoding', method);
        res.setHeader('Content-Length', String(compressed.byteLength));
        const prevVary = String(res.getHeader('Vary') || '');
        if (!/\baccept-encoding\b/i.test(prevVary)) {
          res.append('Vary', 'Accept-Encoding');
        }
        res.end(compressed);
        return true;
      } catch {
        return false;
      }
    };

    res.json = ((body?: unknown) => {
      if (!res.getHeader('Content-Type')) {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
      }
      const raw = JSON.stringify(body);
      if (typeof raw === 'string' && tryCompress(raw)) {
        return res;
      }
      return origJson(body);
    }) as typeof res.json;

    res.send = ((body?: unknown) => {
      if (typeof body === 'string' || Buffer.isBuffer(body)) {
        if (!res.getHeader('Content-Type') && typeof body === 'string') {
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
        }
        if (tryCompress(body)) {
          return res;
        }
      }
      return origSend(body);
    }) as typeof res.send;

    next();
  };
}
