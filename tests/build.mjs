import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Keep developer credentials, bypass settings and ads out of the test bundle.
// Do not overwrite the configured production client in client/dist.
const out = mkdtempSync(join(tmpdir(), 'qr-client-'));
const env = {
  ...process.env, SITE_ORIGIN: 'https://qrit.snjent.com', QR_TEST_CLIENT: out,
  SITE_GOOGLE_VERIFICATION: 'google-test', SITE_BING_VERIFICATION: 'bing-test',
  VITE_USAGE_METRICS: 'true', VITE_DEV_AUTH_BYPASS: 'false',
};
for (const key of ['FIREBASE_API_KEY', 'FIREBASE_AUTH_DOMAIN', 'FIREBASE_PROJECT_ID',
  'FIREBASE_APP_ID', 'ADSENSE_CLIENT', 'ADSENSE_SLOT']) env['VITE_' + key] = '';

function run(...args) {
  const child = spawnSync(process.execPath, args, { env, stdio: 'inherit' });
  if (child.error) throw child.error;
  process.exitCode = child.status ?? 1;
  return child.status === 0;
}

try {
  const npm = process.env.npm_execpath;
  if (run(npm, '--prefix', 'server', 'run', 'build') &&
      run(npm, '--prefix', 'client', 'run', 'build', '--', '--outDir', out)) {
    run('--test', 'tests/browser.test.mjs', 'tests/server.test.mjs', 'tests/site.test.mjs');
  }
} finally {
  rmSync(out, { recursive: true, force: true });
}
