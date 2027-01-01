import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  FileCode2,
  FolderOpen,
  Link2,
  Mail,
  Maximize2,
  Phone,
  Contact,
  MessageSquare,
  MessageCircle,
  Search,
  Sparkles,
  Trash2,
  Type,
  Wifi,
  X,
} from 'lucide-react';
import { AuthImage } from './AuthImage';
import { ConfirmDialog } from './ConfirmDialog';
import type { PresetType, SavedQrCode } from '../types';

interface SavedCodesViewProps {
  items: SavedQrCode[];
  loading: boolean;
  quotaLimit: number;
  onDownload: (qr: SavedQrCode, format: 'png' | 'svg') => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onGoToGenerator: () => void;
}

const PRESET_FILTERS: Array<{ id: 'all' | PresetType; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'url', label: 'URL' },
  { id: 'text', label: 'Text' },
  { id: 'wifi', label: 'Wi-Fi' },
  { id: 'email', label: 'Email' },
  { id: 'phone', label: 'Phone' },
  { id: 'vcard', label: 'vCard' },
  { id: 'sms', label: 'SMS' },
  { id: 'whatsapp', label: 'WhatsApp' },
];

const PRESET_ICON: Record<PresetType, typeof Link2> = {
  url: Link2,
  text: Type,
  wifi: Wifi,
  email: Mail,
  phone: Phone,
  vcard: Contact,
  sms: MessageSquare,
  whatsapp: MessageCircle,
};

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function SavedCodesView({
  items,
  loading,
  quotaLimit,
  onDownload,
  onDelete,
  onGoToGenerator,
}: SavedCodesViewProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | PresetType>('all');
  const [deleteTarget, setDeleteTarget] = useState<SavedQrCode | null>(null);
  const [inspectTarget, setInspectTarget] = useState<SavedQrCode | null>(null);
  const inspectDialogRef = useRef<HTMLDialogElement | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (filter !== 'all' && item.presetType !== filter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.payload.toLowerCase().includes(q) ||
        item.presetType.toLowerCase().includes(q)
      );
    });
  }, [items, search, filter]);

  useEffect(() => {
    const dialog = inspectDialogRef.current;
    if (!dialog) return;
    if (inspectTarget && !dialog.open) {
      dialog.showModal();
    } else if (!inspectTarget && dialog.open) {
      dialog.close();
    }
  }, [inspectTarget]);

  const handleConfirmDelete = async () => {
    const target = deleteTarget;
    setDeleteTarget(null);
    if (target) {
      await onDelete(target.id);
    }
  };

  return (
    <section className="space-y-5">
      {/* Header bar */}
      <div className="glass-card flex flex-col gap-4 rounded-3xl p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight">
            My Saved QR Codes
          </h1>
          <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
            {items.length} of {quotaLimit} active slots used. Delete any code to free up a
            slot immediately.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToGenerator}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-violet-500/20 transition hover:brightness-110"
        >
          <Sparkles className="h-4 w-4" />
          New QR Code
        </button>
      </div>

      {/* Search & filter */}
      {items.length > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
            <input
              type="search"
              aria-label="Search saved codes"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title or payload..."
              className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] py-2.5 pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/65 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {PRESET_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  filter === f.id
                    ? 'bg-violet-600 text-white shadow-sm'
                    : 'border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Content */}
      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="glass-card h-80 animate-pulse rounded-3xl p-4"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="glass-card flex flex-col items-center justify-center rounded-3xl px-6 py-16 text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500/20 to-cyan-500/20 text-violet-600 dark:text-violet-300">
            <FolderOpen className="h-8 w-8" />
          </div>
          <h2 className="font-display text-xl font-bold">No saved QR codes yet</h2>
          <p className="mt-1.5 max-w-md text-sm text-[var(--text-secondary)]">
            Generate your first QR code with custom colors and an optional logo. You can
            store up to {quotaLimit} codes here for instant download.
          </p>
          <button
            type="button"
            onClick={onGoToGenerator}
            className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-violet-600 via-fuchsia-600 to-cyan-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-violet-500/25 transition hover:brightness-110"
          >
            <Sparkles className="h-4 w-4" />
            Create Your First QR Code
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="glass-card rounded-3xl px-6 py-12 text-center text-sm text-[var(--text-secondary)]">
          No QR codes match your current search or filter.
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((item) => {
            const PresetIcon = PRESET_ICON[item.presetType] ?? Link2;
            return (
              <article
                key={item.id}
                className="glass-card group flex flex-col overflow-hidden rounded-3xl p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg"
              >
                <div className="checkerboard-bg relative mb-3.5 flex aspect-square items-center justify-center overflow-hidden rounded-2xl border border-[var(--border-subtle)] p-3">
                  <AuthImage
                    qrId={item.id}
                    alt={item.title}
                    className="h-full w-full rounded-lg object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => setInspectTarget(item)}
                    aria-label={`Inspect ${item.title}`}
                    className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-xl bg-black/55 text-white opacity-0 backdrop-blur-sm transition hover:bg-black/75 group-hover:opacity-100 focus:opacity-100"
                  >
                    <Maximize2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/12 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-violet-700 dark:text-violet-300">
                    <PresetIcon className="h-3 w-3" />
                    {item.presetType}
                  </span>
                  {item.hasLogo && (
                    <span className="rounded-full bg-cyan-500/12 px-2 py-0.5 text-[10px] font-bold text-cyan-700 dark:text-cyan-300">
                      Logo
                    </span>
                  )}
                </div>

                <h2 className="truncate text-sm font-bold text-[var(--text-primary)]">
                  {item.title}
                </h2>
                <p
                  className="mt-0.5 truncate text-xs text-[var(--text-secondary)]"
                  title={item.presetType === 'wifi' ? undefined : item.payload}
                >
                  {item.presetType === 'wifi' ? 'Wi-Fi credentials hidden' : item.payload}
                </p>
                <p className="mt-1.5 text-[11px] text-[var(--text-secondary)]/80">
                  Saved {formatDate(item.createdAt)}
                </p>

                <div className="mt-4 flex items-center gap-1.5 border-t border-[var(--border-subtle)] pt-3">
                  <button
                    type="button"
                    onClick={() => onDownload(item, 'png')}
                    className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-[var(--surface-muted)] px-2.5 py-2 text-[11px] font-bold text-[var(--text-primary)] transition hover:bg-violet-600 hover:text-white"
                  >
                    <Download className="h-3.5 w-3.5" />
                    PNG
                  </button>
                  <button
                    type="button"
                    onClick={() => onDownload(item, 'svg')}
                    className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-[var(--surface-muted)] px-2.5 py-2 text-[11px] font-bold text-[var(--text-primary)] transition hover:bg-cyan-600 hover:text-white"
                  >
                    <FileCode2 className="h-3.5 w-3.5" />
                    SVG
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    aria-label={`Delete ${item.title}`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[var(--text-secondary)] transition hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Inspect / Zoom native modal dialog */}
      <dialog
        ref={inspectDialogRef}
        aria-labelledby="inspect-qr-title"
        onClose={() => setInspectTarget(null)}
        {...({ closedby: 'any' } as Record<string, string>)}
        className="m-auto w-[min(92vw,460px)] rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-6 text-[var(--text-primary)] shadow-2xl"
      >
        {inspectTarget && (
          <div>
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h1
                  id="inspect-qr-title"
                  className="font-display truncate text-lg font-bold"
                >
                  {inspectTarget.title}
                </h1>
                <p className="mt-0.5 break-all text-xs text-[var(--text-secondary)]">
                  {inspectTarget.presetType === 'wifi' ? 'This QR code contains network details.' : inspectTarget.payload}
                </p>
              </div>
              <form method="dialog">
                <button
                  type="submit"
                  aria-label="Close preview"
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </form>
            </div>

            <div className="checkerboard-bg flex aspect-square items-center justify-center rounded-2xl border border-[var(--border-subtle)] p-5">
              <AuthImage
                qrId={inspectTarget.id}
                alt={inspectTarget.title}
                className="h-full w-full rounded-xl object-contain shadow-md"
              />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onDownload(inspectTarget, 'png')}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 py-2.5 text-sm font-bold text-white shadow-md shadow-violet-500/20"
              >
                <Download className="h-4 w-4" />
                Download PNG
              </button>
              <button
                type="button"
                onClick={() => onDownload(inspectTarget, 'svg')}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] py-2.5 text-sm font-bold text-[var(--text-primary)]"
              >
                <FileCode2 className="h-4 w-4" />
                Download SVG
              </button>
            </div>
          </div>
        )}
      </dialog>

      {/* Delete confirmation dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this QR code?"
        description={
          deleteTarget
            ? `"${deleteTarget.title}" will be permanently removed and your saved quota slot will be freed immediately.`
            : ''
        }
        confirmLabel="Delete QR"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </section>
  );
}
