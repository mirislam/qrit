import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const cases = [
  ['URL', { 'preset-url': 'example.org' }, 'https://example.org'],
  ['Text', { 'preset-text': ' Local audit ' }, 'Local audit'],
  ['Wi-Fi', { 'wifi-ssid': 'test;lab', 'wifi-pass': 'demo:,123' }, 'WIFI:T:WPA;S:test\\;lab;P:demo\\:\\,123;H:false;;'],
  ['Email', { 'email-to': 'user@example.org', 'email-subject': 'Hello world' }, 'mailto:user@example.org?subject=Hello+world'],
  ['vCard', { 'contact-name': 'Lee, Kai', 'contact-organization': 'A;B', 'contact-email': 'kai@example.org' },
    'BEGIN:VCARD\r\nVERSION:4.0\r\nFN:Lee\\, Kai\r\nORG:A\\;B\r\nEMAIL:kai@example.org\r\nEND:VCARD\r\n'],
  ['SMS', { 'sms-number': '+1 (555) 010-1234', 'sms-message': 'Hello & hi!' }, 'sms:+15550101234?body=Hello%20%26%20hi%21'],
  ['Chat', { 'whatsapp-number': '+1 555 010 1234', 'whatsapp-message': 'Hi there' }, 'https://wa.me/15550101234?text=Hi%20there'],
  ['Phone', { 'preset-phone': '+1 (555) 0100' }, 'tel:+15550100'],
];

async function launch(t) {
  const browser = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || 'chrome',
    chromiumSandbox: true,
  });
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(6000);
  return page;
}

async function checkExports(page, expected) {
  for (const format of ['png', 'svg']) {
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      page.getByText('Quick ' + format.toUpperCase()).click(),
    ]);
    assert.equal(file.suggestedFilename(), 'qr-code.' + format);
    const bytes = await readFile(await file.path());
    if (format === 'svg') {
      assert.match(bytes.toString(), /<svg .*viewBox="0 0 1024 1024"/);
      assert.doesNotMatch(bytes.toString(), /<script|<foreignObject|href="(?!data:image\/png;base64,)/i);
    }
    // Decode actual downloads at intrinsic resolution using an unrelated reader.
    const result = await page.evaluate(async ({ format, data }) => {
      const img = new Image();
      img.src = 'data:image/' + (format === 'svg' ? 'svg+xml' : format) + ';base64,' + data;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      const pixels = ctx.getImageData(0, 0, img.width, img.height);
      const qr = window.jsQR(pixels.data, img.width, img.height);
      return [img.width, img.height, qr?.data];
    }, { format, data: bytes.toString('base64') });
    assert.deepEqual(result, [1024, 1024, expected], format + ' export');
  }
}

test('guest generator and downloads', async t => {
  const page = await launch(t);
  const requests = [];
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.hostname === 'test.invalid' && /^\/(assets\/[\w.-]+|logo-icon.png|theme.js)?$/.test(url.pathname)) {
      return route.fulfill({ path: (process.env.QR_TEST_CLIENT || 'client/dist') + (url.pathname === '/' ? '/index.html' : url.pathname) });
    }
    if (url.hostname !== 'fonts.googleapis.com') requests.push(url.pathname);
    return route.abort();
  });
  await page.goto('https://test.invalid');
  await page.getByAltText('Live QR code preview').waitFor();
  await page.addScriptTag({ path: 'node_modules/jsqr/dist/jsQR.js' });
  assert.equal(await page.getByRole('navigation', { name: 'Primary navigation' }).count(), 0);
  assert.equal(await page.getByLabel('Sponsored advertisement').count(), 0);
  assert.deepEqual(requests, []);
  page.on('request', req => {
    if (/^https?:/.test(req.url())) requests.push(req.method());
  });
  for (const [preset, inputs, expected] of cases) {
    await t.test(preset, async () => {
      await page.getByRole('button', { name: preset, exact: true }).click();
      for (const [id, value] of Object.entries(inputs)) await page.locator('#' + id).fill(value);
      await checkExports(page, expected);
    });
  }
  for (const shape of ['Square', 'Dots']) {
    await t.test(shape + ' modules', async () => {
      await page.getByRole('button', { name: shape, exact: true }).click();
      await checkExports(page, cases.at(-1)[2]);
    });
  }
  await page.getByRole('button', { name: 'Rounded', exact: true }).click();
  await t.test('print view, resized PNG and review link template', async () => {
    await page.getByText('More export options').click();
    await page.getByLabel('PNG size').selectOption('512');
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Download PNG', exact: true }).click(),
    ]);
    const bytes = await readFile(await file.path());
    assert.equal(bytes.readUInt32BE(16), 512);
    assert.equal(bytes.readUInt32BE(20), 512);
    await page.emulateMedia({ media: 'print' });
    assert.ok(await page.getByAltText('Live QR code preview').isVisible());
    assert.ok(await page.locator('#qr-title').isHidden());
    await page.emulateMedia({ media: 'screen' });
    await page.getByText('More export options').click();
    await page.getByText('Design templates').click();
    await page.getByRole('button', { name: 'Review link' }).click();
    await page.locator('#preset-url').fill('https://example.org/reviews');
    await checkExports(page, 'https://example.org/reviews');
    await page.locator('#preset-url').fill('example.org');
    await page.getByText('Design templates').click();
    await page.getByRole('button', { name: 'Electric Violet' }).click();
    await page.getByRole('button', { name: 'Rounded', exact: true }).click();
  });
  await t.test('logo with gradient and high correction', async () => {
    await page.getByRole('button', { name: 'URL', exact: true }).click();
    await page.locator('input[type=file]').setInputFiles('client/public/logo-icon.png');
    await page.getByLabel('Logo size').waitFor();
    await checkExports(page, cases[0][2]);
    await page.getByLabel('Logo size').fill('0.28');
    await checkExports(page, cases[0][2]);
  });
  await t.test('phone, tablet and desktop in both themes', async () => {
    for (const width of [360, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      for (const colorScheme of ['light', 'dark']) {
        await page.emulateMedia({ colorScheme });
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
        for (const fmt of ['PNG', 'SVG']) {
          const box = await page.getByText('Quick ' + fmt).boundingBox();
          assert.ok(box && box.x >= 0 && box.x + box.width <= width);
        }
      }
    }
  });
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await page.locator('input[type=file]').setInputFiles({
    name: 'invalid.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg><script/></svg>'),
  });
  await page.getByText(/Use a self-contained SVG/).waitFor();
  const largeHeader = await readFile('client/public/logo-icon.png');
  largeHeader.writeUInt32BE(100000, 16);
  await page.locator('input[type=file]').setInputFiles({
    name: 'large.png', mimeType: 'image/png', buffer: largeHeader,
  });
  await page.getByText(/Choose a readable image/).waitFor();
  await page.locator('input[type=file]').setInputFiles({
    name: 'logo.svg', mimeType: 'image/svg+xml',
    buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"><circle cx="24" cy="24" r="20" fill="red"/></svg>'),
  });
  await page.getByLabel('Logo size').waitFor();
  assert.match(await page.getByAltText('Embedded logo preview').getAttribute('src'), /^data:image\/png/);
  await page.locator('input[type=color]').first().fill('#ffffff');
  await page.getByText(/Low contrast/).waitFor();
  await page.getByRole('button', { name: 'Text', exact: true }).click();
  await page.locator('#preset-text').fill('漢'.repeat(1800));
  await page.getByRole('alert').waitFor();
  for (const name of ['Quick PNG', 'Quick SVG', 'Sign in to save design']) {
    assert.ok(await page.getByText(name).isDisabled());
  }
  assert.deepEqual(requests, []);
  assert.deepEqual(errors, []);
  assert.deepEqual(await page.evaluate(() => [Object.keys(localStorage), Object.keys(sessionStorage)]), [[], []]);
});

test('sign-in preserves a guest draft, Save needs consent, logout resets it', async t => {
  const client = createRequire(new URL('../client/package.json', import.meta.url));
  const { createServer } = await import(pathToFileURL(client.resolve('vite')));
  const { sanitizeSvg } = await import('../server/dist/services/storage.js');
  // Exercise the existing local sign-in option using a dev server without .env.
  process.env.VITE_DEV_AUTH_BYPASS = 'true';
  const vite = await createServer({
    root: 'client', envFile: false, mode: 'development',
    server: { host: '127.0.0.1', port: 0, hmr: false },
  });
  await vite.listen();
  t.after(() => vite.close());
  const origin = 'http://127.0.0.1:' + vite.httpServer.address().port;
  const page = await launch(t);
  const writes = [];
  const accountRequests = [];
  await page.route('**/*', route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin !== origin) return route.abort();
    if (!url.pathname.startsWith('/api/')) return route.continue();
    accountRequests.push(req.headers().authorization);
    if (req.method() === 'POST') {
      const input = req.postDataJSON();
      writes.push(input);
      return route.fulfill({ status: 201, json: { item: { ...input, id: 'test' }, count: 1, limit: 50 } });
    }
    return route.fulfill({ json: { items: [], count: 0, limit: 50 } });
  });
  const button = name => page.getByRole('button', { name, exact: true });
  await page.goto(origin);
  await button('Sign out').click();
  await button('Wi-Fi').click();
  await page.locator('#wifi-ssid').fill('Demo');
  await page.locator('#wifi-pass').fill('private-test');
  await page.locator('input[type=file]').setInputFiles('client/public/logo-icon.png');
  await page.getByLabel('Logo size').waitFor();
  await button('Sign in to save design').click();
  await button('Back to generator').click();
  assert.equal(await page.locator('#wifi-pass').inputValue(), 'private-test');
  await button('Sign in to save design').click();
  await button('Continue with Local Dev Bypass').click();
  await button('Save design').waitFor();
  assert.equal(await page.locator('#wifi-pass').inputValue(), 'private-test');
  assert.equal(writes.length, 0);
  await page.setViewportSize({ width: 360, height: 800 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);
  await button('Save design').click();
  await button('Cancel').click();
  assert.equal(writes.length, 0);
  await button('Save design').click();
  await button('Save Wi-Fi').click();
  await page.getByText(/slots used\)\./).waitFor();
  assert.equal(writes.length, 1);
  assert.equal(writes[0].payload, 'WIFI:T:WPA;S:Demo;P:private-test;H:false;;');
  assert.equal(writes[0].config.errorCorrectionLevel, 'H');
  assert.match(writes[0].logoDataUrl, /^data:image\/png;base64,/);
  assert.equal(sanitizeSvg(writes[0].svgContent), writes[0].svgContent);
  assert.ok(accountRequests.every(header => header === 'Bearer dev-bypass-token'));
  await page.getByRole('button', { name: /My QR Codes/ }).click();
  await page.getByText('Wi-Fi credentials hidden').waitFor();
  assert.equal(new URL(page.url()).pathname, '/app/saved');
  assert.match(await page.locator('meta[name=robots]').getAttribute('content'), /noindex/);
  await button('History').click();
  await page.getByRole('heading', { name: 'Generation History' }).waitFor();
  assert.equal(new URL(page.url()).pathname, '/app/history');
  await page.goBack();
  await page.getByText('Wi-Fi credentials hidden').waitFor();
  await button('Sign out').click();
  await button('Wi-Fi').click();
  assert.equal(await page.locator('#wifi-pass').inputValue(), '');
  assert.equal(await page.getByRole('navigation', { name: 'Primary navigation' }).count(), 0);
  assert.equal(await page.getByLabel('Logo size').count(), 0);
  assert.equal(await page.getByText(/private-test/).count(), 0);
});
