import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Express } from 'express';
import helmet from 'helmet';

const defaultRoot = fileURLToPath(new URL('../../client/dist/', import.meta.url));

// Only HTML listed at build time is addressable. Never expose the project or
// storage directory and never treat a missing API or asset as an editor route.
export function mountSite(app: Express, root = defaultRoot) {
  const manifest = path.join(root, 'routes.json');
  if (!existsSync(manifest)) return;
  const { origin, paths, authOrigin } = JSON.parse(readFileSync(manifest, 'utf8')) as {
    origin: string; paths: string[]; authOrigin?: string;
  };
  const pages = new Set(paths);
  const host = new URL(origin).hostname;
  const publicFiles = new Set(['/robots.txt', '/sitemap.xml', '/theme.js', '/logo-icon.png', '/logo-full.jpg']);
  const htmlPolicy = helmet.contentSecurityPolicy({
    directives: {
      'img-src': ["'self'", 'data:', 'blob:', 'https://*.googleusercontent.com'],
      'script-src': ["'self'", 'https://apis.google.com'],
      'connect-src': ["'self'", 'https://*.googleapis.com', ...(authOrigin ? [authOrigin] : [])],
      'frame-src': ["'self'", 'https://accounts.google.com', ...(authOrigin ? [authOrigin] : [])],
      'upgrade-insecure-requests': null,
    },
  });

  app.use('/assets', express.static(path.join(root, 'assets'), {
    index: false, redirect: false, maxAge: '1y', immutable: true,
  }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    if (publicFiles.has(req.path)) return res.sendFile(req.path.slice(1), { root });
    const clean = req.path.replace(/\/index\.html$|\/+$/, '') || '/';
    const route = clean === '/qr-code-generator' ? '/' : clean;
    if (!pages.has(route)) return next();
    if (req.hostname === 'www.' + host) return res.redirect(301, origin + route);
    if (route !== req.path) return res.redirect(301, route);
    if (route.startsWith('/app/')) {
      res.set('X-Robots-Tag', 'noindex, nofollow');
      res.set('Cache-Control', 'private, no-store');
    }
    htmlPolicy(req, res, () => {
      res.sendFile(path.join(route.slice(1), 'index.html'), { root });
    });
  });
}
