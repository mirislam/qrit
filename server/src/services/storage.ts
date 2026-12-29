import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';

const LOGO_MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
};

const MAX_PNG_BYTES = 4 * 1024 * 1024; // 4 MB
const MAX_SVG_BYTES = 3 * 1024 * 1024; // 3 MB
const MAX_LOGO_BYTES = 2 * 1024 * 1024; // 2 MB

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function hashUserId(userId: string): string {
  return crypto.createHash('sha256').update(userId).digest('hex').slice(0, 32);
}

function assertInsideStorage(targetPath: string): string {
  const root = path.resolve(config.storageDir);
  const resolved = path.resolve(targetPath);
  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    throw new Error('Invalid storage path detected');
  }
  return resolved;
}

export function sanitizeSvg(rawSvg: string): string {
  let svg = rawSvg.trim();
  if (!/^<svg[\s>]/i.test(svg) && !/^<\?xml[\s\S]*?<svg[\s>]/i.test(svg)) {
    throw new Error('Invalid SVG content: root <svg> element not found.');
  }

  // Strip XML processing instructions except standard <?xml ...?>
  svg = svg.replace(/<!DOCTYPE[\s\S]*?>/gi, '');
  // Remove <script>, <foreignObject>, <iframe>, <object>, <embed> blocks
  svg = svg.replace(/<(script|foreignObject|iframe|object|embed)\b[\s\S]*?<\/\1>/gi, '');
  svg = svg.replace(/<(script|foreignObject|iframe|object|embed)\b[^>]*\/?>/gi, '');
  // Remove inline event handler attributes (on*)
  svg = svg.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  // Neutralize javascript: URLs inside href/xlink:href
  svg = svg.replace(
    /((?:xlink:)?href\s*=\s*["'])\s*javascript:[^"']*(["'])/gi,
    '$1#$2'
  );

  const bytes = Buffer.byteLength(svg, 'utf8');
  if (bytes > MAX_SVG_BYTES) {
    throw new Error('SVG content exceeds maximum allowed size (3 MB).');
  }

  return svg;
}

export function decodePngDataUrl(dataUrl: string): Buffer {
  const match = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl.trim());
  if (!match) {
    throw new Error('Invalid PNG data URL.');
  }
  const buffer = Buffer.from(match[1], 'base64');
  if (buffer.length > MAX_PNG_BYTES) {
    throw new Error('PNG image exceeds maximum allowed size (4 MB).');
  }
  if (buffer.length < PNG_MAGIC.length || !buffer.subarray(0, 8).equals(PNG_MAGIC)) {
    throw new Error('Uploaded PNG data failed magic-byte validation.');
  }
  return buffer;
}

export function decodeLogoDataUrl(
  dataUrl: string
): { buffer: Buffer; ext: string } {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/.exec(
    dataUrl.trim()
  );
  if (!match) {
    throw new Error('Invalid logo image data URL.');
  }
  const mime = match[1].toLowerCase();
  const ext = LOGO_MIME_TO_EXT[mime];
  if (!ext) {
    throw new Error(`Unsupported logo image type: ${mime}`);
  }
  let buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > MAX_LOGO_BYTES) {
    throw new Error('Embedded logo exceeds maximum allowed size (2 MB).');
  }
  if (ext === 'svg') {
    const cleaned = sanitizeSvg(buffer.toString('utf8'));
    buffer = Buffer.from(cleaned, 'utf8');
  }
  return { buffer, ext };
}

export interface SavedFilePaths {
  pngRelPath: string;
  svgRelPath: string;
  logoRelPath: string | null;
}

export async function saveQrFiles(params: {
  userId: string;
  qrId: string;
  pngBuffer: Buffer;
  svgContent: string;
  logo?: { buffer: Buffer; ext: string } | null;
}): Promise<SavedFilePaths> {
  const userHash = hashUserId(params.userId);
  const qrDir = assertInsideStorage(path.join(config.storageDir, 'qr', userHash));
  await fs.mkdir(qrDir, { recursive: true });

  const pngRelPath = path.join('qr', userHash, `${params.qrId}.png`);
  const svgRelPath = path.join('qr', userHash, `${params.qrId}.svg`);

  const pngFull = assertInsideStorage(path.join(config.storageDir, pngRelPath));
  const svgFull = assertInsideStorage(path.join(config.storageDir, svgRelPath));

  const writtenFiles: string[] = [];

  try {
    await fs.writeFile(pngFull, params.pngBuffer);
    writtenFiles.push(pngFull);

    await fs.writeFile(svgFull, params.svgContent, 'utf8');
    writtenFiles.push(svgFull);

    let logoRelPath: string | null = null;
    if (params.logo) {
      const logoDir = assertInsideStorage(
        path.join(config.storageDir, 'logos', userHash)
      );
      await fs.mkdir(logoDir, { recursive: true });
      logoRelPath = path.join('logos', userHash, `${params.qrId}.${params.logo.ext}`);
      const logoFull = assertInsideStorage(path.join(config.storageDir, logoRelPath));
      await fs.writeFile(logoFull, params.logo.buffer);
      writtenFiles.push(logoFull);
    }

    return { pngRelPath, svgRelPath, logoRelPath };
  } catch (err) {
    await Promise.allSettled(writtenFiles.map((file) => fs.unlink(file)));
    throw err;
  }
}

export async function readQrFile(relPath: string): Promise<Buffer> {
  const fullPath = assertInsideStorage(path.join(config.storageDir, relPath));
  return fs.readFile(fullPath);
}

export async function deleteQrFiles(paths: Array<string | null | undefined>): Promise<void> {
  await Promise.allSettled(
    paths
      .filter((p): p is string => Boolean(p))
      .map((relPath) => {
        const fullPath = assertInsideStorage(path.join(config.storageDir, relPath));
        return fs.unlink(fullPath);
      })
  );
}
