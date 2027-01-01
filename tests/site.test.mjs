import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { before, after, test } from 'node:test';
import { chromium } from 'playwright-core';

const dist = process.env.QR_TEST_CLIENT || 'client/dist';
const canonical = 'https://qrit.snjent.com';
const { paths } = JSON.parse(await readFile(join(dist, 'routes.json'), 'utf8'));
const publicPaths = paths.filter(path => !path.startsWith('/app/'));
let server, base;
before(async () => {
  Object.assign(process.env, {
    CLIENT_DIST_DIR: dist, DEV_AUTH_BYPASS: 'false', FIREBASE_PROJECT_ID: '',
    FIREBASE_CLIENT_EMAIL: '', FIREBASE_PRIVATE_KEY: '', GOOGLE_APPLICATION_CREDENTIALS: '',
  });
  const { app } = await import('../server/dist/app.js');
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = 'http://127.0.0.1:' + server.address().port;
});
after(() => server?.close());

test('public HTML, structured data, internal links and crawl files', async () => {
  const titles = new Set(), descriptions = new Set(), headings = new Set();
  for (const path of publicPaths) {
    const res = await fetch(base + path, { redirect: 'manual' });
    assert.equal(res.status, 200, path);
    const html = await res.text();
    assert.match(html, /<main\b[\s\S]*<h1>[\s\S]*<section[\s\S]*<\/main>/);
    assert.equal(html.match(/<h1>/g)?.length, 1);
    assert.doesNotMatch(html, /noindex|<!--site-/);
    assert.ok(html.includes('<link rel="canonical" href="' + canonical + path + '">'));
    assert.ok(html.includes('property="og:url" content="' + canonical + path + '"'));
    const graph = JSON.parse(html.match(/application\/ld\+json">(.+?)<\/script>/)[1])['@graph'];
    assert.ok(graph.some(node => node['@type'] === 'WebSite'));
    if (path !== '/') assert.ok(graph.some(node => node['@type'] === 'BreadcrumbList'));
    titles.add(html.match(/<title>(.+?)<\/title>/)[1]);
    descriptions.add(html.match(/name="description" content="(.+?)"/)[1]);
    headings.add(html.match(/<h1>(.+?)<\/h1>/)[1]);
    for (const [, href] of html.matchAll(/<a href="(\/[^"]*)"/g)) assert.ok(paths.includes(href), href);
  }
  for (const set of [titles, descriptions, headings]) assert.equal(set.size, publicPaths.length);
  const sitemap = await (await fetch(base + '/sitemap.xml')).text();
  assert.deepEqual([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]), publicPaths.map(path => canonical + path));
  const robots = await (await fetch(base + '/robots.txt')).text();
  assert.ok(robots.includes('Sitemap: ' + canonical + '/sitemap.xml'));
  assert.doesNotMatch(robots, /Disallow: \/app/);
});

test('account shells, canonical redirects and unrecognized requests', async () => {
  for (const suffix of ['saved', 'history']) {
    const res = await fetch(base + '/app/' + suffix);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('x-robots-tag'), /noindex/);
    assert.match(await res.text(), /name="robots" content="noindex/);
  }
  for (const [from, to] of [['/qr-code-generator','/'], ['/index.html','/'], ['/privacy/', '/privacy'], ['/about/index.html','/about']]) {
    const res = await fetch(base + from, { redirect: 'manual' });
    assert.equal(res.status, 301);
    assert.equal(res.headers.get('location'), to);
  }
  for (const path of ['/missing', '/assets/missing.js', '/routes.json', '/app/unknown', '/api/missing', '/private/index.html']) {
    assert.equal((await fetch(base + path)).status, 404, path);
  }
});

test('direct entry, account gates and browser rendering under production headers', async t => {
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', chromiumSandbox: true });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin === base && !url.pathname.startsWith('/api/')) return route.continue();
    errors.push('Unexpected request');
    return route.abort();
  });
  const fields = { wifi: '#wifi-ssid', url: '#preset-url', text: '#preset-text', phone: '#preset-phone', email: '#email-to' };
  for (const [slug, selector] of Object.entries(fields)) {
    await page.goto(base + '/' + slug + '-qr-code-generator');
    await page.locator(selector).waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);
    if (slug === 'url') await page.getByAltText('Live QR code preview').waitFor();
  }
  for (const path of ['/app/saved', '/app/history']) {
    await page.goto(base + path);
    await page.getByText('Sign in to continue').waitFor();
    assert.equal(await page.getByAltText('Live QR code preview').count(), 0);
  }
  await page.goto(base + '/guides/qr-code-print-size');
  assert.equal(await page.locator('#root').count(), 0);
  assert.deepEqual(errors, []);
});

test('keep initial script and style sizes within local build budgets', async () => {
  let js = 0, css = 0;
  for (const file of await readdir(join(dist, 'assets'))) {
    const bytes = (await stat(join(dist, 'assets', file))).size;
    if (file.endsWith('.js')) js += bytes;
    if (file.endsWith('.css')) css += bytes;
  }
  assert.ok(js > 0 && js < 550000, String(js));
  assert.ok(css > 0 && css < 80000, String(css));
});
