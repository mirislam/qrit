import { ExportOptions } from './ExportOptions';
import { metric } from '../lib/metrics';
import { ContactFields } from './ContactFields';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import {
  AlertTriangle,
  Check,
  Download,
  FileCode2,
  ImagePlus,
  Link2,
  Loader2,
  Mail,
  Palette,
  Phone,
  Contact,
  MessageSquare,
  MessageCircle,
  Save,
  ShieldAlert,
  Sparkles,
  Trash2,
  Type,
  Wifi,
} from 'lucide-react';
import {
  buildPresetPayload,
  hasLowContrast,
  type QrRenderResult,
  renderQrCode,
  triggerDownloadDataUrl,
  triggerDownloadText,
  type PresetInputs,
} from '../lib/qrGenerator';
import { rasterizeLogo } from '../lib/logo';
import { ConfirmDialog } from './ConfirmDialog';
import type { CreateQrCodeInput } from '../lib/api';
import type { DotStyle, ErrorCorrectionLevel, PresetType } from '../types';

interface GeneratorViewProps {
  initialPreset: PresetType;
  signedIn: boolean;
  checkingAuth: boolean;
  onSignIn: () => void;
  quotaCount: number;
  quotaLimit: number;
  onSave: (input: CreateQrCodeInput) => Promise<boolean>;
  onOpenSaved: () => void;
  onNotify: (tone: 'success' | 'error' | 'info', text: string) => void;
}

const PRESET_TABS: Array<{ id: PresetType; label: string; icon: typeof Link2 }> = [
  { id: 'url', label: 'URL', icon: Link2 },
  { id: 'text', label: 'Text', icon: Type },
  { id: 'wifi', label: 'Wi-Fi', icon: Wifi },
  { id: 'email', label: 'Email', icon: Mail },
  { id: 'phone', label: 'Phone', icon: Phone },
  { id: 'vcard', label: 'vCard', icon: Contact },
  { id: 'sms', label: 'SMS', icon: MessageSquare },
  { id: 'whatsapp', label: 'Chat', icon: MessageCircle },
];

const DESIGNS = [
  { label: 'Guest Wi-Fi', preset: 'wifi', color: '#075985', shape: 'square' },
  { label: 'Business card', preset: 'vcard', color: '#312e81', shape: 'rounded' },
  { label: 'Event poster', preset: 'url', color: '#701a75', shape: 'square' },
  { label: 'Menu', preset: 'url', color: '#065f46', shape: 'rounded' },
  { label: 'Review link', preset: 'url', color: '#111827', shape: 'square' },
] as const;

const VIBRANT_SWATCHES: Array<{
  name: string;
  fg: string;
  end: string | null;
  bg: string;
}> = [
  { name: 'Electric Violet', fg: '#5b21b6', end: '#ec4899', bg: '#ffffff' },
  { name: 'Ocean Pulse', fg: '#0369a1', end: '#06b6d4', bg: '#ffffff' },
  { name: 'Sunset Flame', fg: '#be123c', end: '#f97316', bg: '#ffffff' },
  { name: 'Emerald Mint', fg: '#047857', end: '#14b8a6', bg: '#ffffff' },
  { name: 'Royal Indigo', fg: '#312e81', end: '#7c3aed', bg: '#ffffff' },
  { name: 'Classic Ink', fg: '#111827', end: null, bg: '#ffffff' },
];

const DOT_STYLES: Array<{ id: DotStyle; label: string }> = [
  { id: 'square', label: 'Square' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'dots', label: 'Dots' },
];

const ECL_OPTIONS: Array<{ id: ErrorCorrectionLevel; label: string; desc: string }> = [
  { id: 'L', label: 'L', desc: '7%' },
  { id: 'M', label: 'M', desc: '15%' },
  { id: 'Q', label: 'Q', desc: '25%' },
  { id: 'H', label: 'H', desc: '30%' },
];

export function GeneratorView({
  initialPreset,
  signedIn,
  checkingAuth,
  onSignIn,
  quotaCount,
  quotaLimit,
  onSave,
  onOpenSaved,
  onNotify,
}: GeneratorViewProps) {
  const [preset, setPreset] = useState<PresetType>(initialPreset);
  const [title, setTitle] = useState('');
  const [inputs, setInputs] = useState<PresetInputs>({
    url: 'https://example.com',
    text: '',
    wifi: { ssid: '', password: '', encryption: 'WPA', hidden: false },
    email: { to: '', subject: '', body: '' },
    phone: '',
    contact: { name: '', organization: '', phone: '', email: '' },
    whatsapp: { number: '', body: '' },
    sms: { number: '', body: '' },
  });

  const [fgColor, setFgColor] = useState('#5b21b6');
  const [fgGradientEnd, setFgGradientEnd] = useState<string | null>('#ec4899');
  const [useGradient, setUseGradient] = useState(true);
  const [bgColor, setBgColor] = useState('#ffffff');
  const [dotStyle, setDotStyle] = useState<DotStyle>('rounded');
  const [ecl, setEcl] = useState<ErrorCorrectionLevel>('M');

  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);
  const [logoName, setLogoName] = useState<string | null>(null);
  const [logoSizeRatio, setLogoSizeRatio] = useState(0.22);
  const [isDraggingLogo, setIsDraggingLogo] = useState(false);

  const [loadingLogo, setLoadingLogo] = useState(false);
  const [confirmWifi, setConfirmWifi] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const payload = useMemo(() => buildPresetPayload(preset, inputs), [preset, inputs]);
  const effectiveEcl: ErrorCorrectionLevel = logoDataUrl ? 'H' : ecl;
  const atLimit = quotaCount >= quotaLimit;
  const quotaPct = Math.min(100, Math.round((quotaCount / Math.max(1, quotaLimit)) * 100));

  const options = useMemo(() => ({
    payload, fgColor, fgGradientEnd: useGradient ? fgGradientEnd : null,
    bgColor, dotStyle, errorCorrectionLevel: effectiveEcl, logoDataUrl, logoSizeRatio,
  }), [payload, fgColor, fgGradientEnd, useGradient, bgColor, dotStyle, effectiveEcl, logoDataUrl, logoSizeRatio]);
  const [render, setRender] = useState<{
    options: typeof options;
    result?: QrRenderResult;
    error?: string;
  } | null>(null);
  // A changed input immediately invalidates both downloads, even during debounce.
  const current = !loadingLogo && render?.options === options ? render : null;
  const previewPng = current?.result?.pngDataUrl;
  const previewSvg = current?.result?.svgContent;
  const renderError = current?.error;

  useEffect(() => {
    metric('tool_view', preset);
  }, [preset]);

  useEffect(() => {
    if (!options.payload) {
      setRender(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const result = await renderQrCode(options);
        if (!cancelled) {
          setRender({ options, result });
          metric('generate_success', preset);
        }
      } catch {
        if (!cancelled) {
          setRender({ options, error: 'Cannot create this code. Shorten the content or change error correction.' });
          metric('generate_failure', preset);
        }
      }
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [options, preset]);

  const handleLogoFile = async (file: File) => {
    if (loadingLogo) return;
    setLoadingLogo(true);
    try {
      setLogoDataUrl(await rasterizeLogo(file));
      setLogoName(file.name);
      onNotify('info', 'Logo embedded! Error correction switched to High (30%).');
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setLoadingLogo(false);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleLogoFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingLogo(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleLogoFile(file);
  };

  const handleSave = async () => {
    if (!signedIn || isSaving || !payload || !previewPng || !previewSvg || atLimit) return;
    setIsSaving(true);
    try {
      const ok = await onSave({
        title: title.trim() || defaultTitle(preset, inputs),
        presetType: preset,
        payload,
        config: {
          fgColor,
          fgGradientEnd: useGradient ? fgGradientEnd : null,
          bgColor,
          dotStyle,
          errorCorrectionLevel: effectiveEcl,
          logoSizeRatio,
          hasLogo: Boolean(logoDataUrl),
        },
        pngDataUrl: previewPng,
        svgContent: previewSvg,
        logoDataUrl,
      });
      if (ok) {
        metric('save_success', preset);
        setTitle('');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleQuickDownload = (format: 'png' | 'svg') => {
    if (!previewSvg || !previewPng) return;
    const safeBase = (title.trim() || 'qr-code')
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 50);

    if (format === 'png' && previewPng) {
      triggerDownloadDataUrl(previewPng, `${safeBase || 'qr-code'}.png`);
    } else if (format === 'svg' && previewSvg) {
      triggerDownloadText(
        previewSvg,
        `${safeBase || 'qr-code'}.svg`,
        'image/svg+xml;charset=utf-8'
      );
    }
    metric('export_initiated', preset, format);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left column: Controls */}
      <section className="controls space-y-5 lg:col-span-7">
        {/* Data Input Card */}
        <div className="glass-card rounded-3xl p-5 shadow-sm sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-extrabold tracking-tight">
                1. Enter QR Data
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Choose a preset format and fill in your content.
              </p>
            </div>
          </div>

          {/* Preset pills */}
          <div className="mb-5 grid grid-cols-4 gap-1.5 sm:grid-cols-8 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/80 p-1">
            {PRESET_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = preset === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={active}
                  title={tab.id === 'whatsapp' ? 'WhatsApp chat' : tab.label}
                  onClick={() => setPreset(tab.id)}
                  className={`flex flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-[11px] font-semibold transition sm:text-xs ${
                    active
                      ? 'bg-[var(--surface-elevated)] text-violet-600 shadow-sm dark:text-violet-300'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <details className="mb-4 text-xs">
            <summary className="cursor-pointer font-semibold text-[var(--accent-primary)]">Design templates</summary>
            <p className="mt-2 text-[var(--text-secondary)]">Choose a tool and style, then enter your own details. For reviews, paste the public review link from your listing.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {DESIGNS.map(design => (
                <button key={design.label} type="button" className="rounded-lg bg-[var(--surface-muted)] px-3 py-2 font-semibold"
                  onClick={() => {
                    setPreset(design.preset);
                    setDotStyle(design.shape);
                    setFgColor(design.color);
                    setBgColor('#ffffff');
                    setUseGradient(false);
                    if (design.preset === 'url' && inputs.url === 'https://example.com') {
                      setInputs(prev => ({ ...prev, url: '' }));
                    }
                  }}>
                  {design.label}
                </button>
              ))}
            </div>
          </details>

          {/* Optional title */}
          <div className="mb-4">
            <label
              htmlFor="qr-title"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-primary)]"
            >
              Label / Title <span className="font-normal text-[var(--text-secondary)]">(optional)</span>
            </label>
            <input
              id="qr-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              placeholder="e.g. Portfolio Website, Cafe Guest Wi-Fi"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/60 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
            />
          </div>

          {/* Preset-specific inputs */}
          {(preset === 'sms' || preset === 'whatsapp' || preset === 'vcard') && (
            <ContactFields preset={preset} inputs={inputs}
              update={changes => setInputs(prev => ({ ...prev, ...changes }))} />
          )}
          {preset === 'url' && (
            <div>
              <label
                htmlFor="preset-url"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-primary)]"
              >
                Website URL
              </label>
              <input
                id="preset-url"
                maxLength={4000}
                type="url"
                value={inputs.url}
                onChange={(e) => setInputs((prev) => ({ ...prev, url: e.target.value }))}
                placeholder="https://your-site.com"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/60 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
              />
            </div>
          )}

          {preset === 'text' && (
            <div>
              <label
                htmlFor="preset-text"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-primary)]"
              >
                Plain Text
              </label>
              <textarea
                id="preset-text"
                rows={4}
                value={inputs.text}
                onChange={(e) => setInputs((prev) => ({ ...prev, text: e.target.value }))}
                maxLength={2000}
                placeholder="Type any message, coupon code, or note..."
                className="w-full resize-y rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/60 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
              />
            </div>
          )}

          {preset === 'wifi' && (
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label
                  htmlFor="wifi-ssid"
                  className="mb-1.5 block text-xs font-semibold text-[var(--text-primary)]"
                >
                  Network Name (SSID)
                </label>
                <input
                  id="wifi-ssid"
                  maxLength={4000}
                  type="text"
                  value={inputs.wifi.ssid}
                  onChange={(e) =>
                    setInputs((prev) => ({
                      ...prev,
                      wifi: { ...prev.wifi, ssid: e.target.value },
                    }))
                  }
                  placeholder="MyHomeWiFi"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                />
              </div>
              <div>
                <label
                  htmlFor="wifi-enc"
                  className="mb-1.5 block text-xs font-semibold text-[var(--text-primary)]"
                >
                  Security
                </label>
                <select
                  id="wifi-enc"
                  value={inputs.wifi.encryption}
                  onChange={(e) =>
                    setInputs((prev) => ({
                      ...prev,
                      wifi: {
                        ...prev.wifi,
                        encryption: e.target.value as 'WPA' | 'WEP' | 'nopass',
                      },
                    }))
                  }
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                >
                  <option value="WPA">WPA / WPA2 / WPA3</option>
                  <option value="WEP">WEP</option>
                  <option value="nopass">None (Open)</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="wifi-pass"
                  className="mb-1.5 block text-xs font-semibold text-[var(--text-primary)]"
                >
                  Password
                </label>
                <input
                  id="wifi-pass"
                  maxLength={4000}
                  type="password"
                  autoComplete="off"
                  disabled={inputs.wifi.encryption === 'nopass'}
                  value={inputs.wifi.password}
                  onChange={(e) =>
                    setInputs((prev) => ({
                      ...prev,
                      wifi: { ...prev.wifi, password: e.target.value },
                    }))
                  }
                  placeholder="Network password"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] disabled:opacity-50 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                />
              </div>
              <label className="sm:col-span-2 inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={inputs.wifi.hidden}
                  onChange={(e) =>
                    setInputs((prev) => ({
                      ...prev,
                      wifi: { ...prev.wifi, hidden: e.target.checked },
                    }))
                  }
                  className="h-4 w-4 rounded accent-violet-600"
                />
                Hidden network
              </label>
            </div>
          )}

          {preset === 'email' && (
            <div className="space-y-3.5">
              <div>
                <label
                  htmlFor="email-to"
                  className="mb-1.5 block text-xs font-semibold text-[var(--text-primary)]"
                >
                  Recipient Email
                </label>
                <input
                  id="email-to"
                  maxLength={4000}
                  type="email"
                  value={inputs.email.to}
                  onChange={(e) =>
                    setInputs((prev) => ({
                      ...prev,
                      email: { ...prev.email, to: e.target.value },
                    }))
                  }
                  placeholder="hello@example.com"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                />
              </div>
              <div>
                <label
                  htmlFor="email-subject"
                  className="mb-1.5 block text-xs font-semibold text-[var(--text-primary)]"
                >
                  Subject
                </label>
                <input
                  id="email-subject"
                  maxLength={4000}
                  type="text"
                  value={inputs.email.subject}
                  onChange={(e) =>
                    setInputs((prev) => ({
                      ...prev,
                      email: { ...prev.email, subject: e.target.value },
                    }))
                  }
                  placeholder="Quick question"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                />
              </div>
              <div>
                <label
                  htmlFor="email-body"
                  className="mb-1.5 block text-xs font-semibold text-[var(--text-primary)]"
                >
                  Message
                </label>
                <textarea
                  id="email-body"
                  maxLength={4000}
                  rows={2}
                  value={inputs.email.body}
                  onChange={(e) =>
                    setInputs((prev) => ({
                      ...prev,
                      email: { ...prev.email, body: e.target.value },
                    }))
                  }
                  placeholder="Optional pre-filled email body"
                  className="w-full resize-y rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                />
              </div>
            </div>
          )}

          {preset === 'phone' && (
            <div>
              <label
                htmlFor="preset-phone"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-primary)]"
              >
                Phone Number
              </label>
              <input
                id="preset-phone"
                maxLength={4000}
                type="tel"
                value={inputs.phone}
                onChange={(e) => setInputs((prev) => ({ ...prev, phone: e.target.value }))}
                placeholder="+1 (555) 123-4567"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
              />
            </div>
          )}
        </div>

        <a href="#preview" className="block text-center text-sm font-semibold text-[var(--accent-primary)] lg:hidden">
          Jump to preview and downloads ↓
        </a>
        {/* Center Logo Upload */}
        <div className="glass-card rounded-3xl p-5 shadow-sm sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-extrabold tracking-tight">
                2. Embed Logo <span className="text-xs font-medium text-[var(--text-secondary)]">(Optional)</span>
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                PNG, JPG, WebP, GIF or SVG up to 2 MB and 4096 × 4096 pixels. Logos use a static crop.
              </p>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
            onChange={handleFileChange}
            className="hidden"
          />

          {!logoDataUrl ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingLogo(true);
              }}
              onDragLeave={() => setIsDraggingLogo(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-7 text-center transition ${
                isDraggingLogo
                  ? 'border-violet-500 bg-violet-500/10'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-muted)]/40 hover:border-violet-400/60 hover:bg-violet-500/5'
              }`}
            >
              <div className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-md">
                <ImagePlus className="h-5 w-5" />
              </div>
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                Drop your logo here, or click to browse
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Uses High error correction. Test the finished code before printing.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3">
                <img
                  src={logoDataUrl}
                  alt="Embedded logo preview"
                  className="h-14 w-14 rounded-xl border border-[var(--border-subtle)] object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                    {logoName ?? 'Embedded Logo'}
                  </p>
                  <p className="text-xs text-emerald-600 dark:text-emerald-400">
                    High error correction (H) enabled
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setLogoDataUrl(null);
                    setLogoName(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-500/20 dark:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
                  <span className="text-[var(--text-primary)]">Logo Size</span>
                  <span className="text-violet-600 dark:text-violet-300">
                    {Math.round(logoSizeRatio * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Logo size"
                  min={0.15}
                  max={0.28}
                  step={0.01}
                  value={logoSizeRatio}
                  onChange={(e) => setLogoSizeRatio(Number(e.target.value))}
                  className="w-full accent-violet-600"
                />
              </div>
            </div>
          )}
        </div>

        {/* Vibrant Style Customization */}
        <div className="glass-card rounded-3xl p-5 shadow-sm sm:p-6">
          <div className="mb-4 flex items-center gap-2">
            <Palette className="h-5 w-5 text-violet-500" />
            <h2 className="font-display text-lg font-extrabold tracking-tight">
              3. Style & Colors
            </h2>
          </div>

          {/* Swatches */}
          <div className="mb-5">
            <p className="mb-2 text-xs font-semibold text-[var(--text-primary)]">
              Vibrant Presets
            </p>
            <div className="flex flex-wrap gap-2">
              {VIBRANT_SWATCHES.map((sw) => {
                const selected =
                  fgColor.toLowerCase() === sw.fg.toLowerCase() &&
                  (useGradient ? fgGradientEnd : null) === sw.end;
                return (
                  <button
                    key={sw.name}
                    type="button"
                    onClick={() => {
                      setFgColor(sw.fg);
                      setFgGradientEnd(sw.end);
                      setUseGradient(Boolean(sw.end));
                      setBgColor(sw.bg);
                    }}
                    title={sw.name}
                    aria-pressed={selected}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                      selected
                        ? 'border-violet-500 bg-violet-500/10 text-violet-700 dark:text-violet-200'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <span
                      className="h-4 w-4 rounded-full shadow-inner"
                      style={{
                        background: sw.end
                          ? `linear-gradient(135deg, ${sw.fg}, ${sw.end})`
                          : sw.fg,
                      }}
                    />
                    {sw.name}
                    {selected && <Check className="h-3 w-3" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Color pickers */}
          <div className="mb-5 grid gap-3 sm:grid-cols-3">
            <label className="flex items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-2.5">
              <input
                type="color"
                value={fgColor}
                onChange={(e) => setFgColor(e.target.value)}
                className="h-8 w-9 cursor-pointer rounded-lg border-0 bg-transparent"
              />
              <div className="text-xs">
                <p className="font-semibold text-[var(--text-primary)]">Primary</p>
                <p className="font-mono text-[10px] text-[var(--text-secondary)] uppercase">
                  {fgColor}
                </p>
              </div>
            </label>

            <div className="flex items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-2.5">
              <input
                type="color"
                aria-label="Gradient end color"
                value={fgGradientEnd ?? '#ec4899'}
                disabled={!useGradient}
                onChange={(e) => setFgGradientEnd(e.target.value)}
                className="h-8 w-9 cursor-pointer rounded-lg border-0 bg-transparent disabled:opacity-40"
              />
              <div className="flex-1 text-xs">
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={useGradient}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setUseGradient(next);
                      if (next && !fgGradientEnd) setFgGradientEnd('#ec4899');
                    }}
                    className="h-3.5 w-3.5 accent-violet-600"
                  />
                  Gradient
                </label>
                <p className="font-mono text-[10px] text-[var(--text-secondary)] uppercase">
                  {useGradient ? fgGradientEnd ?? '#ec4899' : 'Off'}
                </p>
              </div>
            </div>

            <label className="flex items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-2.5">
              <input
                type="color"
                value={bgColor}
                onChange={(e) => setBgColor(e.target.value)}
                className="h-8 w-9 cursor-pointer rounded-lg border-0 bg-transparent"
              />
              <div className="text-xs">
                <p className="font-semibold text-[var(--text-primary)]">Background</p>
                <p className="font-mono text-[10px] text-[var(--text-secondary)] uppercase">
                  {bgColor}
                </p>
              </div>
            </label>
          </div>

          {/* Dot style & ECL */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-xs font-semibold text-[var(--text-primary)]">
                Module Shape
              </p>
              <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/80 p-1">
                {DOT_STYLES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    aria-pressed={dotStyle === st.id}
                    onClick={() => setDotStyle(st.id)}
                    className={`rounded-xl py-2 text-xs font-semibold transition ${
                      dotStyle === st.id
                        ? 'bg-[var(--surface-elevated)] text-violet-600 shadow-sm dark:text-violet-300'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold text-[var(--text-primary)]">
                Error Correction{' '}
                {logoDataUrl && (
                  <span className="font-normal text-emerald-600 dark:text-emerald-400">
                    (Locked to H)
                  </span>
                )}
              </p>
              <div className="grid grid-cols-4 gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/80 p-1">
                {ECL_OPTIONS.map((opt) => {
                  const active = effectiveEcl === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={Boolean(logoDataUrl)}
                      aria-pressed={active}
                      onClick={() => setEcl(opt.id)}
                      className={`rounded-xl py-1.5 text-center transition disabled:cursor-not-allowed ${
                        active
                          ? 'bg-[var(--surface-elevated)] text-violet-600 shadow-sm dark:text-violet-300'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <div className="text-xs font-bold">{opt.label}</div>
                      <div className="text-[10px] opacity-75">{opt.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Right column: Sticky Live Preview */}
      <aside id="preview" className="scroll-mt-40 lg:col-span-5">
        <div className="glass-card sticky top-24 rounded-3xl p-5 shadow-xl shadow-violet-500/10 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-fuchsia-500" />
              <h2 className="font-display text-lg font-extrabold tracking-tight">
                Live Preview
              </h2>
            </div>
            <span className="rounded-full bg-[var(--surface-muted)] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
              {preset} · ECL {effectiveEcl}
            </span>
          </div>

          {/* QR preview stage */}
          <div className="preview-stage checkerboard-bg relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-2xl border border-[var(--border-subtle)] p-6">
            {renderError ? (
              <div className="flex flex-col items-center gap-2 text-center text-sm text-rose-600 dark:text-rose-400">
                <ShieldAlert className="h-8 w-8" />
                <p role="alert">{renderError}</p>
              </div>
            ) : previewPng ? (
              <img
                src={previewPng}
                alt="Live QR code preview"
                className="print-qr h-full w-full max-w-[340px] rounded-xl object-contain shadow-lg"
              />
            ) : (
              <div className="text-center text-sm text-[var(--text-secondary)]">
                {payload ? 'Creating preview…' : 'Enter your data to generate a QR code preview.'}
              </div>
            )}
          </div>

          {hasLowContrast(fgColor, options.fgGradientEnd, bgColor) && (
            <p role="status" className="mt-3 text-xs text-amber-700 dark:text-amber-300">
              Low contrast may make scanning difficult. Try darker modules on a lighter background.
            </p>
          )}

          {signedIn && (
            <div className="mt-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3.5">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--text-primary)]">
                  Saved QR Storage Quota
                </span>
                <span
                  className={`font-bold ${
                    atLimit
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-violet-600 dark:text-violet-300'
                  }`}
                >
                  {quotaCount} / {quotaLimit} used
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    atLimit
                      ? 'bg-gradient-to-r from-rose-500 to-orange-500'
                      : 'bg-gradient-to-r from-violet-500 via-fuchsia-500 to-cyan-500'
                  }`}
                  style={{ width: `${quotaPct}%` }}
                />
              </div>
              {atLimit && (
                <div className="mt-2.5 flex items-start gap-2 text-xs text-rose-600 dark:text-rose-400">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <p>
                    You reached your {quotaLimit} saved QR code limit.{' '}
                    <button
                      type="button"
                      onClick={onOpenSaved}
                      className="font-bold underline"
                    >
                      Delete an older code
                    </button>{' '}
                    to free up a slot.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Actions */}
          <div className="mt-5 space-y-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={!previewPng}
                onClick={() => handleQuickDownload('png')}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-3 py-3.5 text-xs font-bold text-white shadow-md transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Download className="h-3.5 w-3.5" />
                Quick PNG
              </button>
              <button
                type="button"
                disabled={!previewSvg}
                onClick={() => handleQuickDownload('svg')}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-3 py-3.5 text-xs font-bold text-white shadow-md transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <FileCode2 className="h-3.5 w-3.5" />
                Quick SVG
              </button>
            </div>
            <button
              type="button"
              disabled={!previewPng || !previewSvg || checkingAuth || atLimit || isSaving}
              onClick={() => {
                metric('save_intent', preset);
                if (!signedIn) onSignIn();
                else if (preset === 'wifi') setConfirmWifi(true);
                else void handleSave();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-5 py-2.5 text-sm font-bold text-violet-700 transition hover:border-violet-400 disabled:cursor-not-allowed disabled:opacity-50 dark:text-violet-300"
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving to your account...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  {signedIn ? 'Save design' : 'Sign in to save design'}
                </>
              )}
            </button>
          </div>

          <ExportOptions png={previewPng} svg={previewSvg} preset={preset} notify={onNotify} />
          <p className="mt-3 text-center text-[11px] text-[var(--text-secondary)]">
            Download a 1024×1024 PNG or vector SVG without saving.
            {signedIn ? ' Save stores the content, images and logo in your account.' : ' No account required.'}
          </p>
        </div>
      </aside>
      <ConfirmDialog
        open={confirmWifi}
        title="Save Wi-Fi credentials?"
        description="Your account will store the network details and password in the QR data and images. Anyone with the code can read them. You can download instead."
        confirmLabel="Save Wi-Fi"
        destructive={false}
        onCancel={() => setConfirmWifi(false)}
        onConfirm={() => {
          setConfirmWifi(false);
          void handleSave();
        }}
      />
    </div>
  );
}

function defaultTitle(preset: PresetType, inputs: PresetInputs): string {
  switch (preset) {
    case 'url':
      return inputs.url.trim() || 'Website QR';
    case 'text':
      return inputs.text.trim().slice(0, 48) || 'Text QR';
    case 'wifi':
      return inputs.wifi.ssid.trim() ? `Wi-Fi: ${inputs.wifi.ssid.trim()}` : 'Wi-Fi QR';
    case 'email':
      return inputs.email.to.trim() ? `Email: ${inputs.email.to.trim()}` : 'Email QR';
    case 'vcard':
      return inputs.contact.name.trim() || 'Contact QR';
    case 'whatsapp':
      return 'WhatsApp QR';
    case 'sms':
      return 'SMS QR';
    case 'phone':
      return inputs.phone.trim() ? `Call: ${inputs.phone.trim()}` : 'Phone QR';
  }
}
