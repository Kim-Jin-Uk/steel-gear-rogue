import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';

const MIME_MAP: Record<string, string> = {
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8'
};

function servePublicPrefixMiddleware(publicRoot: string) {
  return (req: any, res: any, next: any) => {
    const rawUrl = String(req.url || '');
    const cleanPath = rawUrl.split('?')[0].split('#')[0];
    if (!cleanPath.startsWith('/public/')) return next();
    const rel = cleanPath.slice('/public/'.length);
    const target = path.resolve(publicRoot, rel);
    if (!target.startsWith(publicRoot)) return next();
    if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) return next();
    const ext = path.extname(target).toLowerCase();
    res.statusCode = 200;
    res.setHeader('Content-Type', MIME_MAP[ext] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'no-cache');
    fs.createReadStream(target).pipe(res);
  };
}

export default defineConfig({
  server: { host: true, port: 5173, open: true },
  preview: { host: true, port: 4173 },
  plugins: [
    {
      name: 'sgr-dual-public-prefix',
      configureServer(server) {
        server.middlewares.use(servePublicPrefixMiddleware(path.resolve(__dirname, 'public')));
      },
      configurePreviewServer(server) {
        server.middlewares.use(servePublicPrefixMiddleware(path.resolve(__dirname, 'public')));
      },
      closeBundle() {
        const srcDir = path.resolve(__dirname, 'public');
        const dstDir = path.resolve(__dirname, 'dist', 'public');
        if (fs.existsSync(srcDir) && fs.existsSync(path.resolve(__dirname, 'dist'))) {
          fs.cpSync(srcDir, dstDir, { recursive: true });
        }
      }
    }
  ]
});
