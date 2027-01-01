import { useState } from 'react';
import { rasterizeQr, triggerDownloadDataUrl } from '../lib/qrGenerator';
import { metric } from '../lib/metrics';
import type { PresetType } from '../types';

interface Props {
  png?: string;
  svg?: string;
  preset: PresetType;
  notify: (tone: 'success' | 'error' | 'info', text: string) => void;
}

function imageFile(png: string) {
  const binary = atob(png.split(',')[1]);
  return new File([Uint8Array.from(binary, ch => ch.charCodeAt(0))], 'qr-code.png', { type: 'image/png' });
}

export function ExportOptions({ png, svg, preset, notify }: Props) {
  const [size, setSize] = useState(2048);
  const [busy, setBusy] = useState(false);
  const canCopy = typeof navigator.clipboard?.write === 'function' && 'ClipboardItem' in window;
  const canShare = typeof navigator.share === 'function' && typeof navigator.canShare === 'function';

  async function act(action: 'copy' | 'share' | 'download') {
    if (!png || !svg || busy) return;
    setBusy(true);
    try {
      if (action === 'download') {
        const data = size === 1024 ? png : await rasterizeQr(svg, size);
        triggerDownloadDataUrl(data, 'qr-code-' + size + '.png');
        metric('export_initiated', preset, 'png');
      } else if (action === 'copy') {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': imageFile(png) })]);
        notify('success', 'PNG copied to the clipboard.');
      } else {
        const files = [imageFile(png)];
        if (!navigator.canShare({ files })) throw new Error();
        await navigator.share({ files });
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        notify('error', 'This option is unavailable. Try Quick PNG or Quick SVG.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="mt-4 text-xs">
      <summary className="cursor-pointer font-semibold text-[var(--accent-primary)]">More export options</summary>
      <fieldset disabled={!png || !svg || busy} className="mt-3 space-y-3 disabled:opacity-50">
        <div className="flex flex-wrap items-center gap-3">
          <label>PNG size
            <select className="ml-2 rounded-lg bg-[var(--surface-muted)] p-2" value={size}
              onChange={e => setSize(Number(e.target.value))}>
              {[512, 1024, 2048].map(n => <option key={n} value={n}>{n} px</option>)}
            </select>
          </label>
          <button className="font-semibold underline" onClick={() => act('download')}>Download PNG</button>
        </div>
        <div className="flex flex-wrap gap-4 font-semibold text-[var(--accent-primary)]">
          <button onClick={() => window.print()}>Print QR</button>
          {canCopy && <button onClick={() => act('copy')}>Copy image</button>}
          {canShare && <button onClick={() => act('share')}>Share image</button>}
        </div>
        <p>Copy and share use the 1024 px image. Anyone with the image can read its contents.</p>
      </fieldset>
    </details>
  );
}
