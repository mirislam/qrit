import { useEffect, useRef } from 'react';
import { AlertTriangle } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Accessible native <dialog> modal following Modern Web Guidance:
 * - Uses showModal() (no role="dialog" / aria-modal / manual focus trap)
 * - autofocus on Cancel for destructive confirmations
 * - Resets returnValue on close
 * - Pointer-position light-dismiss fallback when closedBy is unsupported
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  destructive = true,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = 'confirm-dialog-title';

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      const value = dialog.returnValue;
      dialog.returnValue = '';
      if (value === 'confirm') {
        onConfirm();
      } else {
        onCancel();
      }
    };

    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, [onConfirm, onCancel]);

  // Progressive enhancement fallback for light dismiss (Safari lacks closedBy)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    let pressedOutside = false;
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close('cancel');
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
      className="m-auto w-[min(92vw,420px)] rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-6 text-[var(--text-primary)] shadow-2xl"
    >
      <div className="flex items-start gap-3.5">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
            destructive
              ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
              : 'bg-violet-500/15 text-violet-600 dark:text-violet-400'
          }`}
        >
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <h1 id={titleId} className="font-display text-lg font-bold leading-snug">
            {title}
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
            {description}
          </p>
        </div>
      </div>

      <form method="dialog" className="mt-6 flex items-center justify-end gap-2.5">
        <button
          type="submit"
          value="cancel"
          autoFocus
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] transition hover:brightness-95"
        >
          {cancelLabel}
        </button>
        <button
          type="submit"
          value="confirm"
          className={`rounded-xl px-4 py-2 text-sm font-bold text-white shadow-md transition hover:brightness-110 ${
            destructive
              ? 'bg-gradient-to-r from-rose-600 to-pink-600 shadow-rose-500/25'
              : 'bg-gradient-to-r from-violet-600 to-indigo-600 shadow-violet-500/25'
          }`}
        >
          {confirmLabel}
        </button>
      </form>
    </dialog>
  );
}
