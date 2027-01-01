import { app } from './app.js';
import { config } from './config.js';
import { initDb } from './db.js';

async function bootstrap() {
  try {
    await initDb();
    console.log(`[db] Connected to MySQL database "${config.db.database}" and verified tables.`);
  } catch (error) {
    const code = error instanceof Error && 'code' in error ? String(error.code) : '';
    const reason = /^[A-Z0-9_]+$/.test(code) ? code : 'UNKNOWN';
    console.error(`[db] MySQL startup failed (${reason}).`);
    if (reason === 'PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED') {
      console.error('[db] Configure DB_SERVER_PUBLIC_KEY with the trusted MySQL public key. For trusted local MySQL on 127.0.0.1 or ::1, DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true is also supported.');
    }
  }

  app.listen({ port: config.port, host: config.host }, () => {
    console.log(`[server] QR it API listening on ${config.host} port ${config.port}`);
    console.log(`[storage] Local image directory: ${config.storageDir}`);
  });
}

bootstrap();
