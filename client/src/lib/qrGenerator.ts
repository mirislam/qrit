import { contactCard, messageDraft, type Contact } from './contact';
import QRCode from 'qrcode';
import type { DotStyle, ErrorCorrectionLevel, PresetType } from '../types';

export interface WifiInput {
  ssid: string;
  password: string;
  encryption: 'WPA' | 'WEP' | 'nopass';
  hidden: boolean;
}

export interface EmailInput {
  to: string;
  subject: string;
  body: string;
}

export interface PresetInputs {
  url: string;
  text: string;
  wifi: WifiInput;
  email: EmailInput;
  phone: string;
  contact: Contact;
  whatsapp: { number: string; body: string };
  sms: { number: string; body: string };
}

export interface QrRenderOptions {
  payload: string;
  fgColor: string;
  fgGradientEnd: string | null;
  bgColor: string;
  dotStyle: DotStyle;
  errorCorrectionLevel: ErrorCorrectionLevel;
  logoDataUrl: string | null;
  logoSizeRatio: number; // 0.15 - 0.28
  size?: number;
}

export interface QrRenderResult {
  pngDataUrl: string;
  svgContent: string;
  moduleCount: number;
}

function escapeWifiField(value: string): string {
  return value.replace(/([\\;,:])/g, '\\$1');
}

export function buildPresetPayload(preset: PresetType, inputs: PresetInputs): string {
  switch (preset) {
    case 'url': {
      const trimmed = inputs.url.trim();
      if (!trimmed) return '';
      if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) return trimmed;
      return `https://${trimmed}`;
    }
    case 'text':
      return inputs.text.trim();
    case 'wifi': {
      const ssid = inputs.wifi.ssid.trim();
      if (!ssid) return '';
      const t = inputs.wifi.encryption;
      const p = t === 'nopass' ? '' : escapeWifiField(inputs.wifi.password);
      const h = inputs.wifi.hidden ? 'true' : 'false';
      return `WIFI:T:${t};S:${escapeWifiField(ssid)};P:${p};H:${h};;`;
    }
    case 'email': {
      const to = inputs.email.to.trim();
      if (!to) return '';
      const params = new URLSearchParams();
      if (inputs.email.subject.trim()) params.set('subject', inputs.email.subject.trim());
      if (inputs.email.body.trim()) params.set('body', inputs.email.body.trim());
      const query = params.toString();
      return query ? `mailto:${to}?${query}` : `mailto:${to}`;
    }
    case 'vcard':
      return contactCard(inputs.contact);
    case 'sms':
    case 'whatsapp':
      return messageDraft(preset, inputs[preset].number, inputs[preset].body);
    case 'phone': {
      const cleaned = inputs.phone.trim();
      if (!/\d/.test(cleaned)) return '';
      return `tel:${cleaned.replace(/[^\d+]/g, '')}`;
    }
    default:
      return '';
  }
}

export function hasLowContrast(fg: string, end: string | null, bg: string): boolean {
  function luminance(hex: string): number {
    const [r, g, b] = [1, 3, 5].map(offset => {
      const c = parseInt(hex.slice(offset, offset + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  // A warning heuristic, not a scan guarantee. Inverted codes also warrant a check.
  return (luminance(bg) + 0.05) / (Math.max(luminance(fg), luminance(end ?? fg)) + 0.05) < 3;
}

function isInFinderPattern(row: number, col: number, count: number): boolean {
  const inTopLeft = row < 7 && col < 7;
  const inTopRight = row < 7 && col >= count - 7;
  const inBottomLeft = row >= count - 7 && col < 7;
  return inTopLeft || inTopRight || inBottomLeft;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not render the QR image.'));
    img.src = src;
  });
}

function escapeXmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildSvgString(params: {
  size: number;
  quietZone: number;
  cellSize: number;
  moduleCount: number;
  getModule: (r: number, c: number) => boolean;
  fgColor: string;
  fgGradientEnd: string | null;
  bgColor: string;
  dotStyle: DotStyle;
  logoDataUrl: string | null;
  logoSizeRatio: number;
}): string {
  const {
    size,
    quietZone,
    cellSize,
    moduleCount,
    getModule,
    fgColor,
    fgGradientEnd,
    bgColor,
    dotStyle,
    logoDataUrl,
    logoSizeRatio,
  } = params;

  const useGradient = Boolean(fgGradientEnd && fgGradientEnd !== fgColor);
  const fillAttr = useGradient ? 'url(#qr-fg-grad)' : escapeXmlAttr(fgColor);

  const defsParts: string[] = [];
  if (useGradient && fgGradientEnd) {
    defsParts.push(
      `<linearGradient id="qr-fg-grad" gradientUnits="userSpaceOnUse" x1="0%" y1="0%" x2="100%" y2="100%">` +
        `<stop offset="0%" stop-color="${escapeXmlAttr(fgColor)}" />` +
        `<stop offset="100%" stop-color="${escapeXmlAttr(fgGradientEnd)}" />` +
      `</linearGradient>`
    );
  }

  const shapes: string[] = [];

  for (let r = 0; r < moduleCount; r++) {
    for (let c = 0; c < moduleCount; c++) {
      if (!getModule(r, c)) continue;
      // Align shared edges at the intended raster resolution. Fractional
      // seams are especially disruptive inside finder and alignment patterns.
      const x = Math.round(quietZone + c * cellSize);
      const y = Math.round(quietZone + r * cellSize);
      const w = Math.round(quietZone + (c + 1) * cellSize) - x;
      const h = Math.round(quietZone + (r + 1) * cellSize) - y;
      const finder = isInFinderPattern(r, c, moduleCount);
      if (dotStyle === 'dots' && !finder) {
        shapes.push(`<circle cx="${x + w / 2}" cy="${y + h / 2}" r="${(cellSize * 0.44).toFixed(2)}" />`);
      } else {
        const rounding = dotStyle === 'rounded' && !finder ? ` rx="${(cellSize * 0.27).toFixed(2)}"` : '';
        shapes.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}"${rounding} />`);
      }
    }
  }

  let logoMarkup = '';
  if (logoDataUrl) {
    // Size the badge relative to the data area, excluding the quiet zone.
    const logoBoxSize = moduleCount * cellSize * logoSizeRatio;
    const pad = Math.max(10, logoBoxSize * 0.14);
    const badgeSize = logoBoxSize + pad * 2;
    const badgeX = (size - badgeSize) / 2;
    const badgeY = (size - badgeSize) / 2;
    const badgeRadius = badgeSize * 0.22;
    const logoX = (size - logoBoxSize) / 2;
    const logoY = (size - logoBoxSize) / 2;

    defsParts.push(
      `<clipPath id="qr-logo-clip">` +
        `<rect x="${logoX.toFixed(2)}" y="${logoY.toFixed(2)}" width="${logoBoxSize.toFixed(2)}" height="${logoBoxSize.toFixed(2)}" rx="${(logoBoxSize * 0.16).toFixed(2)}" />` +
      `</clipPath>`
    );

    logoMarkup =
      `<rect x="${badgeX.toFixed(2)}" y="${badgeY.toFixed(2)}" width="${badgeSize.toFixed(2)}" height="${badgeSize.toFixed(2)}" rx="${badgeRadius.toFixed(2)}" fill="${escapeXmlAttr(bgColor)}" />` +
      `<image href="${escapeXmlAttr(logoDataUrl)}" x="${logoX.toFixed(2)}" y="${logoY.toFixed(2)}" width="${logoBoxSize.toFixed(2)}" height="${logoBoxSize.toFixed(2)}" preserveAspectRatio="xMidYMid slice" clip-path="url(#qr-logo-clip)" />`;
  }

  const defs = defsParts.length > 0 ? `<defs>${defsParts.join('')}</defs>` : '';

  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="QR Code">` +
    defs +
    `<rect width="${size}" height="${size}" fill="${escapeXmlAttr(bgColor)}" />` +
    `<g fill="${fillAttr}">${shapes.join('')}</g>` +
    logoMarkup +
    `</svg>`
  );
}

export async function renderQrCode(options: QrRenderOptions): Promise<QrRenderResult> {
  if (!options.payload || options.payload.length > 4000 || new TextEncoder().encode(options.payload).length > 4000) {
    throw new Error('QR content exceeds the supported size.');
  }
  const size = options.size ?? 1024;
  const ecl: ErrorCorrectionLevel = options.logoDataUrl
    ? 'H'
    : options.errorCorrectionLevel;

  const qr = QRCode.create(options.payload, {
    errorCorrectionLevel: ecl,
  });

  const moduleCount = qr.modules.size;
  const quietModules = 4;
  const cellSize = size / (moduleCount + quietModules * 2);
  const quietZone = quietModules * cellSize;

  const getModule = (r: number, c: number): boolean => Boolean(qr.modules.get(r, c));

  const svgContent = buildSvgString({
    size,
    quietZone,
    cellSize,
    moduleCount,
    getModule,
    fgColor: options.fgColor,
    fgGradientEnd: options.fgGradientEnd,
    bgColor: options.bgColor,
    dotStyle: options.dotStyle,
    logoDataUrl: options.logoDataUrl,
    logoSizeRatio: options.logoSizeRatio,
  });

  const pngDataUrl = await rasterizeQr(svgContent, size);
  return { pngDataUrl, svgContent, moduleCount };
}

export async function rasterizeQr(svgContent: string, size: number): Promise<string> {
  if (![512, 1024, 2048].includes(size)) throw new Error('Unsupported image size.');
  // Use one geometry for both formats. Rasterizing the SVG as a whole avoids
  // anti-aliased seams between adjacent canvas fills at fractional cell sizes.
  const url = URL.createObjectURL(new Blob([svgContent], { type: 'image/svg+xml' }));
  try {
    const image = await loadImage(url);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize 2D canvas context.');
    ctx.drawImage(image, 0, 0, size, size);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function triggerDownloadDataUrl(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export function triggerDownloadText(content: string, filename: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  triggerDownloadDataUrl(url, filename);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
