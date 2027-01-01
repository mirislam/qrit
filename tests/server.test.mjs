import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const requireServer = createRequire(new URL('../server/package.json', import.meta.url));
const admin = requireServer('firebase-admin');
const mysql = requireServer('mysql2/promise');
const socketPath = process.env.QR_TEST_MYSQL_SOCKET;
const database = 'qr_test_' + randomUUID().replaceAll('-', '');
const ids = new Map([['A', 'ownerA'], ['B', 'ownerB'], ['case', 'ownera']]);

// Never use app database credentials. Only enable DB tests with an explicit
// local disposable socket. Keep token verification at the Firebase boundary.
Object.assign(process.env, {
  NODE_ENV: 'production', DEV_AUTH_BYPASS: 'false', DB_NAME: database, HOST: '',
  MAX_QR_CODES: '50', DB_USER: 'root', DB_PASSWORD: '', GOOGLE_APPLICATION_CREDENTIALS: '',
});
admin.initializeApp({ projectId: 'test-only' });
admin.auth().verifyIdToken = async token => {
  if (!ids.has(token)) throw new Error('Invalid test identity');
  return { uid: ids.get(token) };
};
for (const method of ['createConnection', 'createPool']) {
  const connect = mysql[method];
  mysql[method] = options => {
    assert.ok(socketPath, 'A disposable MySQL socket is required.');
    return connect({ ...options, socketPath });
  };
}

test('production bypass guards', () => {
  for (const [name, args, variable] of [
    ['server', ['dist/index.js'], 'DEV_AUTH_BYPASS'],
    ['client', ['node_modules/vite/bin/vite.js', 'build', '--outDir', 'dist/guard-test'], 'VITE_DEV_AUTH_BYPASS'],
  ]) {
    const result = spawnSync(process.execPath, args, {
      cwd: name, encoding: 'utf8', timeout: 10000,
      env: { ...process.env, [variable]: 'true' },
    });
    assert.equal(result.status, 1, name);
    assert.match(result.stderr, new RegExp(variable + ' is restricted'));
  }
});

test('protected API', async t => {
  const storage = await mkdtemp(join(tmpdir(), 'qr-test-'));
  process.env.STORAGE_DIR = storage;
  t.after(() => rm(storage, { recursive: true, force: true }));
  const { app } = await import('../server/dist/app.js');
  const { config } = await import('../server/dist/config.js');
  assert.equal(config.host, '127.0.0.1');
  const { sanitizeSvg, decodeLogoDataUrl } = await import('../server/dist/services/storage.js');
  const server = app.listen(0, config.host);
  await once(server, 'listening');
  t.after(() => server.close());
  const base = 'http://127.0.0.1:' + server.address().port + '/api/';
  await t.test('only loopback proxies can supply client IP and HTTPS scheme', async () => {
    assert.equal(app.get('trust proxy fn')('192.0.2.20'), false);
    app.get('/api/test-proxy', (req, res) => {
      res.json({ ip: req.ip, secure: req.secure, hostname: req.hostname });
    });
    const response = await fetch(base + 'test-proxy', { headers: {
      'X-Forwarded-For': '192.0.2.5, 203.0.113.7',
      'X-Forwarded-Proto': 'https',
      'X-Forwarded-Host': 'qrit.snjent.com',
    } });
    assert.deepEqual(await response.json(), {
      ip: '203.0.113.7', secure: true, hostname: 'qrit.snjent.com',
    });
  });
  const request = (url, token, method = 'GET', body) => fetch(base + url, {
    method, headers: { ...(token && { Authorization: 'Bearer ' + token }), 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  const codes = 'qrcodes';
  const id = codes + '/' + randomUUID();
  for (const [url, method] of [[codes, 'GET'], [codes, 'POST'], ['history', 'GET'],
    [id + '/image', 'GET'], [id + '/download', 'GET'], [id, 'DELETE']]) {
    assert.equal((await request(url, null, method)).status, 401);
  }
  assert.equal((await request(codes, 'dev-bypass-token')).status, 401);
  assert.equal((await request('history', 'invalid')).status, 401);
  for (const svg of ['<svg><script/></svg>', '<svg onload="test"/>',
    '<svg><image href="https://example.org"/></svg>', '<svg><rect fill="url(test)"/></svg>', '<svg>']) {
    assert.throws(() => sanitizeSvg(svg));
  }
  assert.throws(() => decodeLogoDataUrl('data:image/png;base64,AAAA'));

  await t.test('MySQL quota, owner isolation, retention and cleanup', {
    skip: !socketPath && 'Set QR_TEST_MYSQL_SOCKET to a disposable MySQL instance',
  }, async () => {
    const { initDb, getPool } = await import('../server/dist/db.js');
    await initDb();
    const db = getPool();
    t.after(async () => {
      try {
        await db.query('DROP DATABASE `' + database + '`');
      } finally {
        await db.end();
      }
    });
    const png = await readFile('client/public/logo-icon.png');
    const data = 'data:image/png;base64,' + png.toString('base64');
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10" fill="#000000" /></svg>';
    const body = { title: 'Test', payload: 'test', presetType: 'text', pngDataUrl: data, svgContent: svg };
    const save = (fields = {}) => request(codes, 'A', 'POST', { ...body, ...fields });
    assert.equal((await save({ svgContent: '<svg><script/></svg>' })).status, 400);
    assert.equal((await save({ payload: 'x'.repeat(4001) })).status, 400);
    assert.equal((await request(codes, 'case')).status, 403);
    for (const [presetType, payload] of [
      ['vcard', 'BEGIN:VCARD\r\nVERSION:4.0\r\nFN:Example\r\nEND:VCARD\r\n'],
      ['sms', 'sms:+15550101'], ['whatsapp', 'https://wa.me/15550101'],
    ]) {
      const saved = await save({ presetType, payload });
      assert.equal(saved.status, 201);
      const { item } = await saved.json();
      assert.equal(item.presetType, presetType);
      assert.equal(item.payload, payload);
    }
    for (let i = 0; i < 45; i++) assert.equal((await save()).status, 201);
    const secret = 'synthetic-private';
    const wifi = await save({
      title: secret, presetType: 'wifi', payload: 'WIFI:T:WPA;S:Test;P:' + secret + ';;',
      logoDataUrl: data, svgContent: '<svg><image href="' + data + '"/></svg>',
    });
    assert.equal(wifi.status, 201);
    const qrId = (await wifi.json()).item.id;
    const target = codes + '/' + qrId;
    const concurrent = await Promise.all([save(), save()]);
    assert.deepEqual(concurrent.map(r => r.status).sort(), [201, 403]);
    assert.equal((await (await request(codes, 'A')).json()).count, 50);
    assert.equal((await (await request(codes, 'B')).json()).count, 0);
    for (const url of ['/image', '/download?format=svg', '']) {
      assert.equal((await request(target + url, 'B', url ? 'GET' : 'DELETE')).status, 404);
    }
    assert.deepEqual((await (await request('history', 'B')).json()).items, []);
    assert.deepEqual(Buffer.from(await (await request(target + '/image', 'A')).arrayBuffer()), png);
    for (const format of ['png', 'svg']) {
      const download = await request(target + '/download?format=' + format, 'A');
      assert.equal(download.status, 200);
      assert.match(download.headers.get('content-disposition'), /attachment/);
      await download.arrayBuffer();
    }
    assert.equal((await (await request(target, 'A', 'DELETE')).json()).count, 49);
    assert.equal((await request(target + '/download', 'A')).status, 404);
    assert.ok(!(await readdir(storage, { recursive: true })).some(name => name.includes(qrId)));
    const history = (await (await request('history', 'A')).json()).items.filter(row => row.presetType === 'wifi');
    assert.deepEqual(history.map(row => row.action), ['deleted', 'downloaded', 'downloaded', 'created']);
    assert.ok(history.every(row => !row.canDownload && row.qrCodeId === null));
    assert.ok(!JSON.stringify(history).includes(secret));
    const [rows] = await db.query("SELECT * FROM generation_history WHERE preset_type = 'wifi'");
    assert.ok(!JSON.stringify(rows).includes(secret));
    assert.equal((await save()).status, 201);
    let response;
    for (let i = 0; i < 90; i++) {
      response = await request(codes, 'A', 'POST', {});
      if (response.status === 429) break;
    }
    assert.equal(response.status, 429);
    assert.ok(Number(response.headers.get('retry-after')) > 0);
    assert.equal((await request(codes, 'A')).status, 200);
    assert.equal((await request(codes, 'B', 'POST', {})).status, 400);
  });
});

test('startup and pool use the same trusted MySQL public key', () => {
  // Isolate config loading and intercept both driver calls before any I/O.
  const check = String.raw`
    import assert from 'node:assert/strict';
    import mysql from 'mysql2/promise';
    import { initDb } from './dist/db.js';
    const expected = 'line1\nline2';
    let calls = 0;
    mysql.createConnection = async options => {
      assert.equal(options.serverPublicKey, expected);
      assert.equal(options.database, undefined);
      calls++;
      return { query: async () => {}, end: async () => {} };
    };
    mysql.createPool = options => {
      assert.equal(options.serverPublicKey, expected);
      assert.equal(options.database, 'test_schema');
      calls++;
      return { query: async () => {} };
    };
    await initDb();
    assert.equal(calls, 2);
  `;
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', check], {
    cwd: 'server', encoding: 'utf8', timeout: 10000,
    env: { ...process.env, DB_SERVER_PUBLIC_KEY: 'line1\\nline2', DB_NAME: 'test_schema' },
  });
  assert.equal(result.status, 0, result.stderr);
});

test('MySQL key retrieval requires explicit opt-in and a literal loopback address', () => {
  for (const [host, flag, key, expected] of [
    ['127.0.0.1', '', '', false],
    ['127.0.0.1', 'true', '', true],
    ['::1', 'true', '', true],
    ['localhost', 'true', '', false],
    ['192.0.2.1', 'true', '', false],
    ['127.0.0.1.example.org', 'true', '', false],
    ['127.0.0.1', 'true', 'pinned', false],
  ]) {
    const check = "import {config} from './dist/config.js'; console.log(config.db.allowPublicKeyRetrieval)";
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', check], {
      cwd: 'server', encoding: 'utf8', timeout: 10000,
      env: { ...process.env, DB_HOST: host, DB_ALLOW_PUBLIC_KEY_RETRIEVAL: flag, DB_SERVER_PUBLIC_KEY: key },
    });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.trim(), String(expected), host);
  }
});
