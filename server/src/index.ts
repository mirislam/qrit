import { app } from './app.js';
import { config } from './config.js';
import { initDb } from './db.js';

async function bootstrap() {
  try {
    await initDb();
    console.log(`[db] Connected to MySQL database "${config.db.database}" and verified tables.`);
  } catch {
    console.error(
      '[db] Could not connect to MySQL on startup. Make sure MySQL is running and server/.env matches your credentials.',
    );
  }

  const host = config.devAuthBypass ? '127.0.0.1' : undefined;
  app.listen({ port: config.port, host }, () => {
    console.log(`[server] QR it API listening on http://localhost:${config.port}`);
    console.log(`[storage] Local image directory: ${config.storageDir}`);
  });
}

bootstrap();
