import dotenv from 'dotenv';
import path from 'node:path';

dotenv.config();

const parseBoolean = (value: string | undefined, fallback = false): boolean => {
  if (!value) return fallback;
  return /^(true|1)$/i.test(value.trim());
};

const devAuthBypass = parseBoolean(process.env.DEV_AUTH_BYPASS);
if (devAuthBypass && process.env.NODE_ENV !== 'development') {
  throw new Error('DEV_AUTH_BYPASS is restricted to development.');
}

const maxQrCodes = Number(process.env.MAX_QR_CODES ?? 50);
if (!Number.isSafeInteger(maxQrCodes) || maxQrCodes < 1) {
  throw new Error('MAX_QR_CODES must be a positive integer.');
}

const dbHost = process.env.DB_HOST ?? '127.0.0.1';
const serverPublicKey = process.env.DB_SERVER_PUBLIC_KEY?.replace(/\\n/g, '\n') || undefined;
// Never trust a hostname to resolve to loopback. A pinned key takes precedence.
const allowPublicKeyRetrieval = !serverPublicKey &&
  (dbHost === '127.0.0.1' || dbHost === '::1') &&
  parseBoolean(process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL);

export const config = {
  host: devAuthBypass ? '127.0.0.1' : process.env.HOST?.trim() || '127.0.0.1',
  port: Number(process.env.PORT ?? 4000),
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
  maxQrCodes,
  storageDir: path.resolve(process.cwd(), process.env.STORAGE_DIR ?? './storage'),
  db: {
    host: dbHost,
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER ?? 'root',
    password: process.env.DB_PASSWORD ?? '',
    serverPublicKey,
    allowPublicKeyRetrieval,
    database: process.env.DB_NAME ?? 'qr_it',
  },
  firebase: {
    projectId: process.env.FIREBASE_PROJECT_ID ?? '',
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL ?? '',
    privateKey: (process.env.FIREBASE_PRIVATE_KEY ?? '').replace(/\\n/g, '\n'),
    googleApplicationCredentials: process.env.GOOGLE_APPLICATION_CREDENTIALS ?? '',
  },
  devAuthBypass,
} as const;
