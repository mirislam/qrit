import admin from 'firebase-admin';
import type { ResultSetHeader } from 'mysql2/promise';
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
  } catch {
    firebaseConfigured = false;
    console.error('[auth] Failed to initialize Firebase Admin.');
  }
}

initFirebaseAdmin();

export function isFirebaseAdminReady(): boolean {
  return firebaseConfigured;
}

async function registerUser(user: AuthUser): Promise<boolean> {
  const db = getPool();
  // The original schema uses a case-insensitive primary key. Never update a
  // different Firebase identity on a collation collision. mysql2 enables
  // FOUND_ROWS by default, so repeat logins count even if nothing changed.
  await db.query('INSERT INTO users (id) VALUES (?) ON DUPLICATE KEY UPDATE id = id', [user.uid]);
  const [result] = await db.query<ResultSetHeader>(
    `UPDATE users SET email = ?, display_name = ?, photo_url = ?, last_login_at = CURRENT_TIMESTAMP
     WHERE id = ? AND CAST(id AS BINARY) = CAST(? AS BINARY)`,
    [user.email, user.displayName, user.photoURL, user.uid, user.uid]
  );
  return result.affectedRows === 1;
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in with Google.' });
    return;
  }

  let user: AuthUser;
  if (config.devAuthBypass && token === 'dev-bypass-token') {
    user = {
      uid: 'dev-local-user',
      email: 'dev@qr-it.local',
      displayName: 'Local Developer',
      photoURL: null,
    };
  } else {
    if (!firebaseConfigured) {
      res.status(503).json({ error: 'Account services are unavailable.' });
      return;
    }
    try {
      const decoded = await admin.auth().verifyIdToken(token);
      user = {
        uid: decoded.uid,
        email: decoded.email ?? null,
        displayName: decoded.name ?? null,
        photoURL: decoded.picture ?? null,
      };
    } catch {
      res.status(401).json({ error: 'Invalid or expired authentication token.' });
      return;
    }
  }

  if (!(await registerUser(user))) {
    res.status(403).json({ error: 'Account identity does not match.' });
    return;
  }
  req.user = user;
  res.setHeader('Cache-Control', 'private, no-store');
  next();
}
