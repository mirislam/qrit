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
    case 'phone': {
      const cleaned = inputs.phone.trim();
      if (!cleaned) return '';
      return `tel:${cleaned.replace(/[^\d+]/g, '')}`;
    }
    default:
      return '';
  }
}

function isInFinderPattern(row: number, col: number, count: number): boolean {
  const inTopLeft = row < 7 && col < 7;
  const inTopRight = row < 7 && col >= count - 7;
  const inBottomLeft = row >= count - 7 && col < 7;
  return inTopLeft || inTopRight || inBottomLeft;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load embedded logo image.'));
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
      `<linearGradient id="qr-fg-grad" x1="0%" y1="0%" x2="100%" y2="100%">` +
        `<stop offset="0%" stop-color="${escapeXmlAttr(fgColor)}" />` +
        `<stop offset="100%" stop-color="${escapeXmlAttr(fgGradientEnd)}" />` +
      `</linearGradient>`
    );
  }

  const shapes: string[] = [];

  for (let r = 0; r < moduleCount; r++) {
    for (let c = 0; c < moduleCount; c++) {
      if (!getModule(r, c)) continue;
      const x = quietZone + c * cellSize;
      const y = quietZone + r * cellSize;
      const finder = isInFinderPattern(r, c, moduleCount);

      if (dotStyle === 'dots' && !finder) {
        const cx = (x + cellSize / 2).toFixed(2);
        const cy = (y + cellSize / 2).toFixed(2);
        const radius = (cellSize * 0.44).toFixed(2);
        shapes.push(`<circle cx="${cx}" cy="${cy}" r="${radius}" />`);
      } else if (dotStyle === 'rounded' || (dotStyle === 'dots' && finder)) {
        const inset = finder ? 0 : cellSize * 0.04;
        const w = (cellSize - inset * 2).toFixed(2);
        const rx = (cellSize * (finder ? 0.22 : 0.34)).toFixed(2);
        shapes.push(
          `<rect x="${(x + inset).toFixed(2)}" y="${(y + inset).toFixed(2)}" width="${w}" height="${w}" rx="${rx}" />`
        );
      } else {
        // Add tiny bleed to prevent hairline gaps in SVG viewers
        const w = (cellSize + 0.35).toFixed(2);
        shapes.push(
          `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w}" height="${w}" />`
        );
      }
    }
  }

  let logoMarkup = '';
  if (logoDataUrl) {
    const logoBoxSize = size * logoSizeRatio;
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

  // Draw PNG on offscreen canvas
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context.');
  }

  // Background
  ctx.fillStyle = options.bgColor;
  ctx.fillRect(0, 0, size, size);

  // Foreground fill (solid or vibrant diagonal gradient)
  if (options.fgGradientEnd && options.fgGradientEnd !== options.fgColor) {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, options.fgColor);
    grad.addColorStop(1, options.fgGradientEnd);
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = options.fgColor;
  }

  for (let r = 0; r < moduleCount; r++) {
    for (let c = 0; c < moduleCount; c++) {
      if (!getModule(r, c)) continue;
      const x = quietZone + c * cellSize;
      const y = quietZone + r * cellSize;
      const finder = isInFinderPattern(r, c, moduleCount);

      if (options.dotStyle === 'dots' && !finder) {
        ctx.beginPath();
        ctx.arc(x + cellSize / 2, y + cellSize / 2, cellSize * 0.44, 0, Math.PI * 2);
        ctx.fill();
      } else if (options.dotStyle === 'rounded' || (options.dotStyle === 'dots' && finder)) {
        const inset = finder ? 0 : cellSize * 0.04;
        const w = cellSize - inset * 2;
        const radius = cellSize * (finder ? 0.22 : 0.34);
        drawRoundedRect(ctx, x + inset, y + inset, w, w, radius);
        ctx.fill();
      } else {
        ctx.fillRect(x, y, cellSize + 0.4, cellSize + 0.4);
      }
    }
  }

  // Embed optional logo with rounded protective badge
  if (options.logoDataUrl) {
    const img = await loadImage(options.logoDataUrl);
    const logoBoxSize = size * options.logoSizeRatio;
    const pad = Math.max(10, logoBoxSize * 0.14);
    const badgeSize = logoBoxSize + pad * 2;
    const badgeX = (size - badgeSize) / 2;
    const badgeY = (size - badgeSize) / 2;
    const logoX = (size - logoBoxSize) / 2;
    const logoY = (size - logoBoxSize) / 2;

    ctx.fillStyle = options.bgColor;
    drawRoundedRect(ctx, badgeX, badgeY, badgeSize, badgeSize, badgeSize * 0.22);
    ctx.fill();

    // Subtle crisp ring around badge
    ctx.strokeStyle = 'rgba(0,0,0,0.06)';
    ctx.lineWidth = Math.max(2, size * 0.002);
    ctx.stroke();

    // Center-crop image into rounded square
    ctx.save();
    drawRoundedRect(ctx, logoX, logoY, logoBoxSize, logoBoxSize, logoBoxSize * 0.16);
    ctx.clip();

    const imgRatio = img.width / (img.height || 1);
    let drawW = logoBoxSize;
    let drawH = logoBoxSize;
    let drawX = logoX;
    let drawY = logoY;
    if (imgRatio > 1) {
      drawW = logoBoxSize * imgRatio;
      drawX = logoX - (drawW - logoBoxSize) / 2;
    } else if (imgRatio < 1) {
      drawH = logoBoxSize / imgRatio;
      drawY = logoY - (drawH - logoBoxSize) / 2;
    }
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
    ctx.restore();
  }

  const pngDataUrl = canvas.toDataURL('image/png');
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

  return { pngDataUrl, svgContent, moduleCount };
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
