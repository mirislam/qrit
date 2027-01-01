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
    assert.match(html, /<header\b[^>]*>\s*<a class="wordmark" href="\/"><img src="\/logo-icon\.png"/, path);
    assert.ok(html.includes('<a href="/privacy">Privacy policy</a>'), path);
    assert.match(html, /<main\b[\s\S]*<h1>[\s\S]*<section[\s\S]*<\/main>/);
    assert.equal(html.match(/<h1>/g)?.length, 1);
    assert.doesNotMatch(html, /noindex|<!--site-/);
    assert.match(html, /name="google-site-verification" content="google-test"/);
    assert.match(html, /name="msvalidate.01" content="bing-test"/);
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
  const fields = { whatsapp: '#whatsapp-number', vcard: '#contact-name', sms: '#sms-number', wifi: '#wifi-ssid', url: '#preset-url', text: '#preset-text', phone: '#preset-phone', email: '#email-to' };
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
  await page.getByRole('link', { name: 'Privacy policy' }).click();
  await page.getByRole('heading', { name: 'Privacy policy', level: 1 }).waitFor();
  const intro = await page.locator('.intro p').innerText();
  assert.match(intro, /We do not sell your information to third parties/);
  assert.match(intro, /download QR codes without signing in/);
  assert.match(intro, /save codes for later/);
  const logo = page.locator('header .wordmark img');
  await logo.evaluate(image => image.decode());
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);
  await logo.click();
  await page.locator('#preset-url').waitFor();
  assert.deepEqual(errors, []);
});

test('optional usage reporting omits identifiers, content and Wi-Fi events', async t => {
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', chromiumSandbox: true });
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  const reports = [];
  await page.route('**/metrics/qr-it', route => {
    const request = route.request();
    reports.push([request.postDataJSON(), request.headers().referer, request.headers().cookie]);
    return route.fulfill({ status: 204 });
  });
  await page.goto(base);
  await page.getByAltText('Live QR code preview').waitFor();
  assert.deepEqual(reports, []);
  const consent = page.getByLabel('Share optional tool usage counts');
  await consent.check();
  await page.getByRole('button', { name: 'Text', exact: true }).click();
  await page.locator('#preset-text').fill('private-test');
  await Promise.all([page.waitForResponse(res => res.url().endsWith('/metrics/qr-it') && res.request().postDataJSON().event === 'export_initiated'),
    page.getByText('Quick SVG').click()]);
  await page.getByRole('button', { name: 'Wi-Fi', exact: true }).click();
  await page.locator('#wifi-ssid').fill('sample-private-network');
  await page.locator('#wifi-pass').fill('private-test');
  await page.getByText('Quick PNG').click();
  await consent.uncheck();
  await page.getByRole('button', { name: 'Phone', exact: true }).click();
  await page.locator('#preset-phone').fill('+15550101');
  await page.getByText('Quick PNG').click();
  assert.deepEqual(reports, [
    [{ event: 'tool_view', preset: 'text' }, undefined, undefined],
    [{ event: 'generate_success', preset: 'text' }, undefined, undefined],
    [{ event: 'export_initiated', preset: 'text', format: 'svg' }, undefined, undefined],
  ]);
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
