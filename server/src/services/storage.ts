import { SaxesParser } from 'saxes';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';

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

// Accept only the vocabulary produced by client/src/lib/qrGenerator.ts.
// Reject unknown markup rather than attempting to rewrite uploaded XML.
const elements = new Set(['svg', 'defs', 'linearGradient', 'stop', 'clipPath', 'rect', 'g', 'circle', 'image']);
const attributes = new Set([
  'viewBox', 'width', 'height', 'role', 'aria-label', 'id', 'x1', 'x2', 'y1', 'y2',
  'gradientUnits', 'offset', 'x', 'y', 'cx', 'cy', 'r', 'rx', 'preserveAspectRatio',
]);

export function sanitizeSvg(rawSvg: string): string {
  const svg = rawSvg.trim();
  if (Buffer.byteLength(svg, 'utf8') > MAX_SVG_BYTES) {
    throw new Error('SVG content exceeds maximum allowed size (3 MB).');
  }

  const invalid = (): never => { throw new Error('Invalid QR SVG.'); };
  const parser = new SaxesParser();
  let depth = 0;
  let images = 0;
  parser.on('error', invalid);
  parser.on('doctype', invalid);
  parser.on('processinginstruction', invalid);
  parser.on('cdata', invalid);
  parser.on('text', text => { if (text.trim()) invalid(); });
  parser.on('opentag', tag => {
    if (!elements.has(tag.name) || ++depth > 8) invalid();
    if ((depth === 1) !== (tag.name === 'svg')) invalid();
    if (tag.name === 'image' && ++images > 1) invalid();
    for (const [key, value] of Object.entries(tag.attributes)) {
      if (key === 'xmlns') {
        if (value !== 'http://www.w3.org/2000/svg') invalid();
      } else if (key === 'href') {
        if (tag.name !== 'image') invalid();
        decodeLogoDataUrl(value);
      } else if (key === 'fill' || key === 'stop-color') {
        if (!/^#[0-9a-f]{6}$/i.test(value) && value !== 'url(#qr-fg-grad)') invalid();
      } else if (key === 'clip-path') {
        if (value !== 'url(#qr-logo-clip)') invalid();
      } else if (!attributes.has(key) || !/^[\w. %+-]{1,80}$/.test(value)) {
        invalid();
      }
    }
  });
  parser.on('closetag', () => { depth--; });
  parser.write(svg).close();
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
  if (buffer.length < 33 || !buffer.subarray(0, 8).equals(PNG_MAGIC) ||
      buffer.toString('ascii', 12, 16) !== 'IHDR') {
    throw new Error('Uploaded PNG data failed magic-byte validation.');
  }
  const width = buffer.readUInt32BE(16);
  const height = buffer.readUInt32BE(20);
  if (!width || !height || width > 4096 || height > 4096) {
    throw new Error('Invalid PNG dimensions.');
  }
  return buffer;
}

export function decodeLogoDataUrl(
  dataUrl: string
): { buffer: Buffer; ext: string } {
  // New uploads contain only the rasterized snapshot, never the original SVG.
  const buffer = decodePngDataUrl(dataUrl);
  if (buffer.length > MAX_LOGO_BYTES) {
    throw new Error('Embedded logo exceeds maximum allowed size (2 MB).');
  }
  return { buffer, ext: 'png' };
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
