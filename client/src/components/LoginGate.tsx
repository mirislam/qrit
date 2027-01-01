import { useEffect, useRef } from 'react';
import { AlertCircle, Wrench } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function LoginGate({ onClose }: { onClose: () => void }) {
  const { signIn, signInDev, error, clearError, firebaseReady, devBypassAvailable } =
    useAuth();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="login-title"
      onClose={onClose}
      className="glass-card relative m-auto w-[min(92vw,440px)] rounded-3xl p-7 text-[var(--text-primary)] shadow-xl sm:p-8"
    >
      <div className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-gradient-to-br from-violet-500/25 to-cyan-500/25 blur-2xl" />
      <div className="relative">
        <img
          src="/logo-icon.png"
          alt="QR it logo"
          className="mb-5 h-14 w-14 rounded-2xl object-cover shadow-lg shadow-pink-500/25"
        />

        <h2 id="login-title" className="font-display text-2xl font-extrabold tracking-tight">
          Sign in to save designs
        </h2>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          Your draft stays open while you sign in. Choose Save design afterwards
          to store it in your account. You can download without signing in.
        </p>

        {error && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="flex-1">
              <p>{error}</p>
              <button
                type="button"
                onClick={clearError}
                className="mt-1 font-semibold underline"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {!firebaseReady && !devBypassAvailable && (
          <p role="status" className="mt-4 text-sm">Google sign-in is unavailable right now.</p>
        )}

        <div className="mt-6 space-y-3">
          <button
            type="button"
            onClick={signIn}
            disabled={!firebaseReady}
            className="flex w-full items-center justify-center gap-3 rounded-2xl bg-gradient-to-r from-violet-600 via-fuchsia-600 to-cyan-600 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-violet-500/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-xs font-extrabold text-violet-700 shadow-sm">
              G
            </span>
            Continue with Google
          </button>

          {devBypassAvailable && (
            <button
              type="button"
              onClick={signInDev}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-5 py-3 text-xs font-semibold text-[var(--text-primary)] transition hover:border-violet-400/50"
            >
              <Wrench className="h-4 w-4 text-violet-500" />
              Continue with Local Dev Bypass
            </button>
          )}
        </div>

        <form method="dialog" className="mt-4 text-center">
          <button className="text-sm font-semibold underline">Back to generator</button>
        </form>
      </div>
    </dialog>
  );
}
