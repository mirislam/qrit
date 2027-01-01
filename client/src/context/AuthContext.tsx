import { metric } from '../lib/metrics';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  isDevAuthBypass,
  isFirebaseConfigured,
  signInWithGoogle,
  signOutUser,
  subscribeToAuth,
} from '../lib/firebase';
import type { AppUser } from '../types';

interface AuthContextValue {
  user: AppUser | null;
  loading: boolean;
  error: string | null;
  firebaseReady: boolean;
  devBypassAvailable: boolean;
  signIn: () => Promise<void>;
  signInDev: () => void;
  signOut: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const DEV_USER: AppUser = {
  uid: 'dev-local-user',
  email: 'dev@qr-it.local',
  displayName: 'Local Developer',
  photoURL: null,
  isDevBypass: true,
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      if (isDevAuthBypass) {
        setUser(DEV_USER);
      }
      setLoading(false);
      return;
    }

    const unsubscribe = subscribeToAuth((fbUser) => {
      if (fbUser) {
        setUser({
          uid: fbUser.uid,
          email: fbUser.email,
          displayName: fbUser.displayName,
          photoURL: fbUser.photoURL,
        });
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const signIn = useCallback(async () => {
    setError(null);
    try {
      await signInWithGoogle();
      metric('sign_in_success');
    } catch (err) {
      const msg = (err as Error).message || 'Google Sign-In failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setError(msg);
      }
    }
  }, []);

  const signInDev = useCallback(() => {
    if (isDevAuthBypass) {
      setError(null);
      setUser(DEV_USER);
    }
  }, []);

  const signOut = useCallback(async () => {
    setError(null);
    if (user?.isDevBypass) {
      setUser(null);
      return;
    }
    await signOutUser();
  }, [user]);

  const clearError = useCallback(() => setError(null), []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        error,
        firebaseReady: isFirebaseConfigured,
        devBypassAvailable: isDevAuthBypass,
        signIn,
        signInDev,
        signOut,
        clearError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>.');
  return ctx;
}
