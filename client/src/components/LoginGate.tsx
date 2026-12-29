import {
  AlertCircle,
  Download,
  History,
  ImagePlus,
  QrCode,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function LoginGate() {
  const { signIn, signInDev, error, clearError, firebaseReady, devBypassAvailable } =
    useAuth();

  const features = [
    {
      icon: Sparkles,
      title: 'Vibrant Presets & Styles',
      desc: 'Create URL, Text, Wi-Fi, Email, and Phone QR codes with rounded dots and rich gradients.',
      accent: 'from-violet-500 to-fuchsia-500',
    },
    {
      icon: ImagePlus,
      title: 'Embedded Brand Logos',
      desc: 'Drop in your logo or icon with automatic High error correction so every code scans reliably.',
      accent: 'from-fuchsia-500 to-rose-500',
    },
    {
      icon: Download,
      title: 'PNG & Vector SVG Export',
      desc: 'Keep up to 50 saved QR codes and re-download crisp 1024px PNG or scalable SVG anytime.',
      accent: 'from-cyan-500 to-blue-500',
    },
    {
      icon: History,
      title: 'Full Generation History',
      desc: 'Track every created, downloaded, and deleted QR code in your personal activity log.',
      accent: 'from-emerald-500 to-teal-500',
    },
  ];

  return (
    <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="grid items-center gap-10 lg:grid-cols-12">
        {/* Hero copy */}
        <div className="lg:col-span-7">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-violet-500/25 bg-violet-500/10 px-3.5 py-1 text-xs font-semibold text-violet-700 dark:text-violet-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>100% Free Forever · Google Login Prevents Abuse</span>
          </div>

          <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
            Design{' '}
            <span className="bg-gradient-to-r from-violet-600 via-fuchsia-500 to-cyan-500 bg-clip-text text-transparent">
              vibrant QR codes
            </span>{' '}
            with your brand in seconds.
          </h1>

          <p className="mt-4 max-w-2xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
            Generate custom QR codes for links, Wi-Fi, emails, phones, and plain text.
            Embed your own logo, download crisp PNG or SVG files, and keep up to 50
            codes saved with full history — completely free.
          </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {features.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="glass-card rounded-2xl p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div
                    className={`mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${feat.accent} text-white shadow-md`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="text-sm font-bold text-[var(--text-primary)]">
                    {feat.title}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {feat.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Sign-in card */}
        <div className="lg:col-span-5">
          <div className="glass-card relative overflow-hidden rounded-3xl p-7 shadow-xl shadow-violet-500/10 sm:p-8">
            <div className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-gradient-to-br from-violet-500/25 to-cyan-500/25 blur-2xl" />
            <div className="relative">
              <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 via-fuchsia-500 to-cyan-500 text-white shadow-lg shadow-violet-500/30">
                <QrCode className="h-7 w-7" />
              </div>

              <h2 className="font-display text-2xl font-extrabold tracking-tight">
                Sign in to start generating
              </h2>
              <p className="mt-2 text-sm text-[var(--text-secondary)]">
                No credit card required. Sign in with Google to save up to 50 QR codes
                and keep your generation history synced.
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

              {!firebaseReady && (
                <div className="mt-4 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-200">
                  <p className="font-bold">Firebase config needed</p>
                  <p className="mt-1 leading-relaxed">
                    Add your Firebase Web App credentials to{' '}
                    <code className="rounded bg-black/10 px-1 py-0.5 dark:bg-white/10">
                      client/.env
                    </code>{' '}
                    (see{' '}
                    <code className="rounded bg-black/10 px-1 py-0.5 dark:bg-white/10">
                      client/.env.example
                    </code>
                    ) to enable Google Sign-In.
                  </p>
                </div>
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

              <p className="mt-5 text-center text-[11px] text-[var(--text-secondary)]">
                Authentication uses Firebase Google Sign-In. Your generated QR codes are
                stored securely in our MySQL + file storage backend.
              </p>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
