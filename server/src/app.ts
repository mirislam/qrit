import { mountSite } from './site.js';
import { mutationLimit } from './middleware/mutationLimit.js';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { config } from './config.js';
import { checkDbHealth } from './db.js';
import { isFirebaseAdminReady, requireAuth } from './middleware/auth.js';
import historyRouter from './routes/history.js';
import qrCodesRouter from './routes/qrcodes.js';

export const app = express();

// Only a same-host reverse proxy may supply the original client and scheme.
app.set('trust proxy', 'loopback');

app.use(
  helmet({
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

const allowedOrigins = config.clientOrigin
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Authorization', 'Content-Type'],
  })
);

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

app.use('/api/qrcodes', requireAuth, mutationLimit(), express.json({ limit: '8mb' }), qrCodesRouter);
app.use('/api/history', requireAuth, historyRouter);

mountSite(app, process.env.CLIENT_DIST_DIR);

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  const status = 'status' in err ? err.status : null;
  if (status === 400 || status === 413) {
    res.status(status).json({ error: status === 413 ? 'Request too large.' : 'Invalid request.' });
    return;
  }
  console.error('[server] Unhandled request error.');
  res.status(500).json({ error: 'Internal server error.' });
});
