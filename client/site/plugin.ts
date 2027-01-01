import type { Connect, Plugin } from 'vite';
import { pages } from './pages';
import { render } from './render';

const byPath = new Map(pages.map(page => [page.path, page]));
const filename = (path: string) => path === '/' ? 'index.html' : path.slice(1) + '/index.html';

export function sitePlugin(origin: string, authDomain?: string): Plugin {
  const authOrigin = authDomain ? new URL('https://' + authDomain).origin : undefined;
  const parsed = new URL(origin);
  if (parsed.protocol !== 'https:' || parsed.origin !== origin) {
    throw new Error('SITE_ORIGIN must be an HTTPS origin without a trailing slash.');
  }
  const urls = pages.filter(page => !page.account).map(page => origin + page.path);
  const files: Record<string, string> = {
    'robots.txt': `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`,
    'sitemap.xml': `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(url => `  <url><loc>${url}</loc></url>`).join('\n')}\n</urlset>\n`,
  };
  // Vite's default SPA fallback would otherwise turn missing pages into 200s.
  function routes(preview: boolean): Connect.NextHandleFunction {
    return (req, res, next) => {
      const path = req.url?.split('?')[0] ?? '/';
      const normalized = path.replace(/\/index\.html$|\/+$/, '') || '/';
      const canonical = normalized === '/qr-code-generator' ? '/' : normalized;
      if (byPath.has(canonical)) {
        if (canonical !== path) {
          res.writeHead(301, { Location: canonical }).end();
          return;
        }
        if (preview) req.url = '/' + filename(path);
      } else if (Object.hasOwn(files, path.slice(1))) {
        res.setHeader('Content-Type', path.endsWith('.xml') ? 'application/xml' : 'text/plain');
        res.end(files[path.slice(1)]);
        return;
      } else if (!path.startsWith('/api/') && (req.headers.accept?.includes('text/html') || !path.includes('.')) &&
        !/^\/(?:@|src\/|node_modules\/|assets\/)/.test(path)) {
        res.writeHead(404).end('Page not found');
        return;
      }
      next();
    };
  }
  return {
    name: 'qr-public-pages',
    enforce: 'post',
    configureServer(server) { server.middlewares.use(routes(false)); },
    configurePreviewServer(server) { server.middlewares.use(routes(true)); },
    transformIndexHtml(html, ctx) {
      if (!ctx.server) return html;
      const path = (ctx.originalUrl || ctx.path).split('?')[0];
      return render(html, byPath.get(path) ?? pages[0], origin);
    },
    generateBundle(_, bundle) {
      const index = bundle['index.html'];
      if (index?.type !== 'asset' || typeof index.source !== 'string') throw new Error('Missing HTML template.');
      const template = index.source;
      for (const page of pages) {
        const source = render(template, page, origin);
        if (page.path === '/') index.source = source;
        else this.emitFile({ type: 'asset', fileName: filename(page.path), source });
      }
      for (const [fileName, source] of Object.entries(files)) this.emitFile({ type: 'asset', fileName, source });
      this.emitFile({ type: 'asset', fileName: 'routes.json', source: JSON.stringify({ origin, authOrigin, paths: [...byPath.keys()] }) });
    },
  };
}
