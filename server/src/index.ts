import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { config } from './config.js';
import { checkDbHealth, initDb } from './db.js';
import { isFirebaseAdminReady, requireAuth } from './middleware/auth.js';
import historyRouter from './routes/history.js';
import qrCodesRouter from './routes/qrcodes.js';

const app = express();

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

const allowedOrigins = config.clientOrigin
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins.length > 0 ? allowedOrigins : true,
    credentials: true,
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Authorization', 'Content-Type'],
  })
);

app.use(express.json({ limit: '8mb' }));

app.get('/api/health', async (_req: Request, res: Response) => {
  const dbOk = await checkDbHealth();
  res.status(dbOk ? 200 : 503).json({
    status: dbOk ? 'ok' : 'degraded',
    database: dbOk ? 'connected' : 'unreachable',
    firebaseAdmin: isFirebaseAdminReady() ? 'configured' : 'not_configured',
    devAuthBypass: config.devAuthBypass,
    maxQrCodes: config.maxQrCodes,
  });
});

app.use('/api/qrcodes', requireAuth, qrCodesRouter);
app.use('/api/history', requireAuth, historyRouter);

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[server] Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error.' });
});

async function bootstrap() {
  try {
    await initDb();
    console.log(`[db] Connected to MySQL database "${config.db.database}" and verified tables.`);
  } catch (err) {
    console.error(
      '[db] Could not connect to MySQL on startup. Make sure MySQL is running and server/.env matches your credentials.',
      (err as Error).message
    );
  }

  app.listen(config.port, () => {
    console.log(`[server] QR_it API listening on http://localhost:${config.port}`);
    console.log(`[storage] Local image directory: ${config.storageDir}`);
  });
}

bootstrap();
