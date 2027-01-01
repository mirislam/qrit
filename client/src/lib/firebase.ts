import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID ?? '',
};

export const isDevAuthBypass =
  import.meta.env.DEV && /^(true|1)$/i.test(String(import.meta.env.VITE_DEV_AUTH_BYPASS).trim());

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;

if (isFirebaseConfigured) {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
}

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export async function signInWithGoogle(): Promise<User | null> {
  if (!auth) {
    throw new Error(
      'Firebase is not configured yet. Add your VITE_FIREBASE_* keys to client/.env.'
    );
  }
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  if (!auth) return;
  await signOut(auth);
}

export function subscribeToAuth(callback: (user: User | null) => void): () => void {
  if (!auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, callback);
}

export async function getIdToken(expectedUid?: string): Promise<string | null> {
  if (isDevAuthBypass && !auth?.currentUser) {
    return !expectedUid || expectedUid === 'dev-local-user' ? 'dev-bypass-token' : null;
  }
  const user = auth?.currentUser;
  if (!user || (expectedUid && user.uid !== expectedUid)) return null;
  const token = await user.getIdToken();
  return auth?.currentUser === user ? token : null;
}
