import {
  Download,
  FileCode2,
  History as HistoryIcon,
  PlusCircle,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type { HistoryEntry } from '../types';

interface HistoryViewProps {
  items: HistoryEntry[];
  loading: boolean;
  onRefresh: () => void;
  onDownloadById: (qrId: string, title: string, format: 'png' | 'svg') => Promise<void>;
}

const ACTION_META: Record<
  HistoryEntry['action'],
  { label: string; icon: typeof PlusCircle; badgeClass: string }
> = {
  created: {
    label: 'Created',
    icon: PlusCircle,
    badgeClass:
      'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
  },
  downloaded: {
    label: 'Downloaded',
    icon: Download,
    badgeClass: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/25',
  },
  deleted: {
    label: 'Deleted',
    icon: Trash2,
    badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/25',
  },
};

function formatTimestamp(iso: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function HistoryView({
  items,
  loading,
  onRefresh,
  onDownloadById,
}: HistoryViewProps) {
  return (
    <section className="space-y-5">
      <div className="glass-card flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5 sm:p-6">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight">
            Generation History
          </h1>
          <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
            Complete audit log of your QR code generations, downloads, and deletions.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-4 py-2 text-xs font-bold text-[var(--text-primary)] transition hover:border-violet-400/50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {loading && items.length === 0 ? (
        <div className="glass-card space-y-3 rounded-3xl p-6">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-14 animate-pulse rounded-2xl bg-[var(--surface-muted)]" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="glass-card flex flex-col items-center justify-center rounded-3xl px-6 py-16 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--surface-muted)] text-[var(--text-secondary)]">
            <HistoryIcon className="h-7 w-7" />
          </div>
          <h2 className="font-display text-lg font-bold">No activity yet</h2>
          <p className="mt-1 max-w-sm text-sm text-[var(--text-secondary)]">
            Once you generate, download, or delete QR codes, every event will appear here.
          </p>
        </div>
      ) : (
        <div className="glass-card overflow-hidden rounded-3xl">
          <ul className="divide-y divide-[var(--border-subtle)]">
            {items.map((entry) => {
              const meta = ACTION_META[entry.action];
              const Icon = meta.icon;
              return (
                <li
                  key={entry.id}
                  className="flex flex-col gap-3 px-5 py-4 transition hover:bg-[var(--surface-muted)]/35 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      className={`mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold ${meta.badgeClass}`}
                    >
                      <Icon className="h-3 w-3" />
                      {meta.label}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-bold text-[var(--text-primary)]">
                          {entry.title}
                        </p>
                        <span className="rounded-md bg-[var(--surface-muted)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                          {entry.presetType}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                        {entry.payloadPreview}
                      </p>
                      <p className="mt-1 text-[11px] text-[var(--text-secondary)]/80">
                        {formatTimestamp(entry.createdAt)}
                      </p>
                    </div>
                  </div>

                  {entry.canDownload && entry.qrCodeId ? (
                    <div className="flex shrink-0 items-center gap-1.5 sm:pl-4">
                      <button
                        type="button"
                        onClick={() =>
                          onDownloadById(entry.qrCodeId!, entry.title, 'png')
                        }
                        className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-violet-400/50 hover:text-violet-600 dark:hover:text-violet-300"
                      >
                        <Download className="h-3.5 w-3.5" />
                        PNG
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onDownloadById(entry.qrCodeId!, entry.title, 'svg')
                        }
                        className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-cyan-400/50 hover:text-cyan-600 dark:hover:text-cyan-300"
                      >
                        <FileCode2 className="h-3.5 w-3.5" />
                        SVG
                      </button>
                    </div>
                  ) : (
                    <span className="shrink-0 text-[11px] italic text-[var(--text-secondary)]/70">
                      {entry.action === 'deleted' ? 'Removed' : 'Unavailable'}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
