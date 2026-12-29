import admin from 'firebase-admin';
import type { NextFunction, Request, Response } from 'express';
import { config } from '../config.js';
import { getPool } from '../db.js';

export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

let firebaseInitialized = false;
let firebaseConfigured = false;

function initFirebaseAdmin(): void {
  if (firebaseInitialized) return;
  firebaseInitialized = true;

  if (admin.apps.length > 0) {
    firebaseConfigured = true;
    return;
  }

  try {
    const { projectId, clientEmail, privateKey, googleApplicationCredentials } =
      config.firebase;

    if (projectId && clientEmail && privateKey) {
      admin.initializeApp({
        credential: admin.credential.cert({
          projectId,
          clientEmail,
          privateKey,
        }),
      });
      firebaseConfigured = true;
      console.log('[auth] Firebase Admin initialized with service account env vars.');
    } else if (googleApplicationCredentials) {
      admin.initializeApp({
        credential: admin.credential.applicationDefault(),
      });
      firebaseConfigured = true;
      console.log('[auth] Firebase Admin initialized with application default credentials.');
    } else {
      console.warn(
        '[auth] Firebase Admin credentials not configured. ' +
          'Set FIREBASE_PROJECT_ID/FIREBASE_CLIENT_EMAIL/FIREBASE_PRIVATE_KEY or GOOGLE_APPLICATION_CREDENTIALS in server/.env.'
      );
      if (config.devAuthBypass) {
        console.warn('[auth] DEV_AUTH_BYPASS=true is active (local development only).');
      }
    }
  } catch (err) {
    firebaseConfigured = false;
    console.error('[auth] Failed to initialize Firebase Admin:', err);
  }
}

initFirebaseAdmin();

export function isFirebaseAdminReady(): boolean {
  return firebaseConfigured;
}

async function upsertUser(user: AuthUser): Promise<void> {
  const db = getPool();
  await db.query(
    `INSERT INTO users (id, email, display_name, photo_url)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       email = VALUES(email),
       display_name = VALUES(display_name),
       photo_url = VALUES(photo_url),
       last_login_at = CURRENT_TIMESTAMP`,
    [user.uid, user.email, user.displayName, user.photoURL]
  );
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  const token =
    authHeader && authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';

  if (config.devAuthBypass && (!token || token === 'dev-bypass-token')) {
    const devUser: AuthUser = {
      uid: 'dev-local-user',
      email: 'dev@qr-it.local',
      displayName: 'Local Developer',
      photoURL: null,
    };
    try {
      await upsertUser(devUser);
      req.user = devUser;
      next();
    } catch (err) {
      next(err);
    }
    return;
  }

  if (!firebaseConfigured) {
    res.status(503).json({
      error:
        'Firebase Admin is not configured on the server. Configure service account credentials in server/.env or enable DEV_AUTH_BYPASS=true for local development.',
    });
    return;
  }

  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in with Google.' });
    return;
  }

  try {
    const decoded = await admin.auth().verifyIdToken(token);
    const user: AuthUser = {
      uid: decoded.uid,
      email: decoded.email ?? null,
      displayName: decoded.name ?? null,
      photoURL: decoded.picture ?? null,
    };
    await upsertUser(user);
    req.user = user;
    next();
  } catch (err) {
    console.warn('[auth] Token verification failed:', (err as Error).message);
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}
