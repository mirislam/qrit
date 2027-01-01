import { useEffect, useState } from 'react';
import {
  FolderKanban,
  History,
  LogOut,
  Moon,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  getResolvedScheme,
  subscribeSchemeChanges,
  toggleColorScheme,
  type ResolvedScheme,
} from '../lib/theme';
import type { ActiveTab } from '../types';

interface HeaderProps {
  onSignIn: () => void;
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  quotaCount: number;
  quotaLimit: number;
}

export function Header({
  onSignIn,
  activeTab,
  onTabChange,
  quotaCount,
  quotaLimit,
}: HeaderProps) {
  const { user, loading, signOut } = useAuth();
  const [scheme, setScheme] = useState<ResolvedScheme>(() => getResolvedScheme());

  useEffect(() => {
    return subscribeSchemeChanges(setScheme);
  }, []);

  const handleToggleTheme = () => {
    setScheme(toggleColorScheme());
  };

  const quotaPct = Math.min(100, Math.round((quotaCount / Math.max(1, quotaLimit)) * 100));
  const nearLimit = quotaCount >= Math.max(1, quotaLimit - 5);

  const navItems: Array<{ id: ActiveTab; label: string; icon: typeof Sparkles; badge?: string }> = [
    { id: 'generator', label: 'Generator', icon: Sparkles },
    { id: 'saved', label: 'My QR Codes', icon: FolderKanban, badge: `${quotaCount}/${quotaLimit}` },
    { id: 'history', label: 'History', icon: History },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--surface-card)] backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand */}
        <button
          type="button"
          onClick={() => onTabChange('generator')}
          className="group flex items-center gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 rounded-xl"
        >
          <img
            src="/logo-icon.png"
            alt="QR it logo"
            className="h-10 w-10 rounded-xl object-cover shadow-lg shadow-pink-500/20 transition-transform duration-200 group-hover:scale-105"
          />
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-display text-lg font-extrabold tracking-tight bg-gradient-to-r from-violet-600 via-fuchsia-500 to-cyan-500 bg-clip-text text-transparent">
                QR it
              </span>
              <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                Free
              </span>
            </div>
            <p className="hidden text-[11px] text-[var(--text-secondary)] sm:block">
              Vibrant QR Studio
            </p>
          </div>
        </button>

        {!user && (
          <nav className="header-links" aria-label="Explore">
            <a href={activeTab === 'generator' ? '#tools' : '/#tools'}>QR tools</a>
            <a href={activeTab === 'generator' ? '#guides' : '/#guides'}>Guides</a>
          </nav>
        )}
        {user && (
          <nav
            aria-label="Primary navigation"
            className="order-3 flex w-full items-center gap-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/80 p-1 md:order-2 md:w-auto"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => onTabChange(item.id)}
                  className={`flex flex-1 items-center justify-center gap-1 rounded-xl px-1 py-2 text-xs sm:gap-1.5 sm:px-3.5 font-semibold transition-all sm:flex-none sm:text-sm ${
                    isActive
                      ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-500/25'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)]/70 hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="hidden h-4 w-4 shrink-0 sm:block" />
                  <span>{item.label}</span>
                  {item.badge && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : nearLimit
                            ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                            : 'bg-violet-500/15 text-violet-700 dark:text-violet-300'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        )}

        {/* Right controls */}
        <div className="order-2 flex items-center gap-2 md:order-3">
          {user && (
            <div
              className="hidden items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-2.5 py-1.5 lg:flex"
              title={`${quotaCount} of ${quotaLimit} saved QR codes used`}
            >
              <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[var(--surface-muted)]">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    nearLimit
                      ? 'bg-gradient-to-r from-amber-500 to-rose-500'
                      : 'bg-gradient-to-r from-violet-500 via-fuchsia-500 to-cyan-500'
                  }`}
                  style={{ width: `${quotaPct}%` }}
                />
              </div>
              <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                {quotaCount}/{quotaLimit}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={handleToggleTheme}
            aria-label={`Switch to ${scheme === 'dark' ? 'light' : 'dark'} theme`}
            title={`Switch to ${scheme === 'dark' ? 'light' : 'dark'} theme`}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--text-primary)] transition hover:border-violet-400/50 hover:text-violet-600 dark:hover:text-violet-300"
          >
            {scheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {!user && !loading && (
            <button
              type="button"
              onClick={onSignIn}
              className="rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Sign in
            </button>
          )}
          {user && (
            <div className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] py-1 pl-1.5 pr-2">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName ?? 'User avatar'}
                  className="h-7 w-7 rounded-lg object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-pink-500 text-xs font-bold text-white">
                  {(user.displayName ?? user.email ?? 'U').slice(0, 1).toUpperCase()}
                </div>
              )}
              <span className="hidden max-w-[110px] truncate text-xs font-medium text-[var(--text-primary)] sm:inline">
                {user.displayName ?? user.email ?? 'Account'}
              </span>
              <button
                type="button"
                onClick={() => {
                  if (document.getElementById('root')?.dataset.preset) onTabChange('generator');
                  void signOut();
                }}
                title="Sign out"
                aria-label="Sign out"
                className="ml-0.5 rounded-lg p-1 text-[var(--text-secondary)] transition hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
