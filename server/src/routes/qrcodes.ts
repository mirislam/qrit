import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { config } from '../config.js';
import { getPool } from '../db.js';
import {
  decodeLogoDataUrl,
  decodePngDataUrl,
  deleteQrFiles,
  readQrFile,
  sanitizeSvg,
  saveQrFiles,
} from '../services/storage.js';

const router = Router();

const ALLOWED_PRESETS = new Set(['url', 'text', 'wifi', 'email', 'phone', 'vcard', 'sms', 'whatsapp']);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface QrCodeRow extends RowDataPacket {
  id: string;
  user_id: string;
  title: string;
  preset_type: string;
  payload: string;
  config_json: unknown;
  png_path: string;
  svg_path: string;
  logo_path: string | null;
  created_at: Date;
  updated_at: Date;
}

function formatQrRecord(row: QrCodeRow) {
  let parsedConfig: Record<string, unknown> = {};
  if (typeof row.config_json === 'string') {
    try {
      parsedConfig = JSON.parse(row.config_json) as Record<string, unknown>;
    } catch {
      parsedConfig = {};
    }
  } else if (row.config_json && typeof row.config_json === 'object') {
    parsedConfig = row.config_json as Record<string, unknown>;
  }

  return {
    id: row.id,
    title: row.title,
    presetType: row.preset_type,
    payload: row.payload,
    config: parsedConfig,
    hasLogo: Boolean(row.logo_path),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function sanitizeFilename(title: string, ext: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${base || 'qr-code'}.${ext}`;
}

function historyTitle(preset: string, title: string): string {
  return preset === 'wifi' ? 'Wi-Fi QR' : title;
}

function makePayloadPreview(payload: string, preset: string): string {
  if (preset === 'wifi') return 'Network details hidden';
  const normalized = payload.replace(/\s+/g, ' ').trim();
  return normalized.length > 140 ? `${normalized.slice(0, 137)}...` : normalized;
}

// GET /api/qrcodes
router.get('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user!.uid;
    const db = getPool();
    const [rows] = await db.query<QrCodeRow[]>(
      `SELECT id, user_id, title, preset_type, payload, config_json, png_path, svg_path, logo_path, created_at, updated_at
       FROM qr_codes
       WHERE user_id = ?
       ORDER BY created_at DESC`,
      [userId]
    );

    res.json({
      items: rows.map(formatQrRecord),
      count: rows.length,
      limit: config.maxQrCodes,
    });
  } catch {
    console.error('[qrcodes] GET failed.');
    res.status(500).json({ error: 'Failed to load saved QR codes.' });
  }
});

// POST /api/qrcodes
router.post('/', async (req: Request, res: Response): Promise<void> => {
  const userId = req.user!.uid;
  const body = (req.body ?? {}) as Record<string, unknown>;

  const rawPayload = typeof body.payload === 'string' ? body.payload : '';
  const rawTitle = typeof body.title === 'string' ? body.title.trim() : '';
  const presetType =
    typeof body.presetType === 'string' && ALLOWED_PRESETS.has(body.presetType)
      ? body.presetType
      : 'url';
  const rawConfig =
    body.config && typeof body.config === 'object' && !Array.isArray(body.config)
      ? (body.config as Record<string, unknown>)
      : {};
  const pngDataUrl = typeof body.pngDataUrl === 'string' ? body.pngDataUrl : '';
  const svgContentRaw = typeof body.svgContent === 'string' ? body.svgContent : '';
  const logoDataUrl =
    typeof body.logoDataUrl === 'string' && body.logoDataUrl.trim().length > 0
      ? body.logoDataUrl
      : null;

  if (!rawPayload.trim()) {
    res.status(400).json({ error: 'QR code data payload is required.' });
    return;
  }
  if (rawPayload.length > 4000) {
    res.status(400).json({ error: 'QR code data exceeds maximum length (4000 characters).' });
    return;
  }

  let pngBuffer: Buffer;
  let svgContent: string;
  let logo: { buffer: Buffer; ext: string } | null = null;

  try {
    pngBuffer = decodePngDataUrl(pngDataUrl);
    svgContent = sanitizeSvg(svgContentRaw);
    if (logoDataUrl) {
      logo = decodeLogoDataUrl(logoDataUrl);
    }
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
    return;
  }

  const title = (rawTitle || makePayloadPreview(rawPayload, presetType)).slice(0, 255);
  const qrId = crypto.randomUUID();
  const payloadPreview = makePayloadPreview(rawPayload, presetType);

  const db = getPool();
  const conn = await db.getConnection();
  let savedPaths: { pngRelPath: string; svgRelPath: string; logoRelPath: string | null } | null =
    null;

  try {
    await conn.beginTransaction();

    // Lock a stable row even when the user has no saved codes yet.
    await conn.query('SELECT id FROM users WHERE id = ? FOR UPDATE', [userId]);
    const [existing] = await conn.query<RowDataPacket[]>(
      `SELECT id FROM qr_codes WHERE user_id = ? FOR UPDATE`,
      [userId]
    );

    if (existing.length >= config.maxQrCodes) {
      await conn.rollback();
      res.status(403).json({
        error: `Quota reached (${existing.length}/${config.maxQrCodes}). Delete an existing QR code to free up a slot.`,
        count: existing.length,
        limit: config.maxQrCodes,
      });
      return;
    }

    savedPaths = await saveQrFiles({
      userId,
      qrId,
      pngBuffer,
      svgContent,
      logo,
    });

    await conn.query<ResultSetHeader>(
      `INSERT INTO qr_codes (id, user_id, title, preset_type, payload, config_json, png_path, svg_path, logo_path)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        qrId,
        userId,
        title,
        presetType,
        rawPayload,
        JSON.stringify(rawConfig),
        savedPaths.pngRelPath,
        savedPaths.svgRelPath,
        savedPaths.logoRelPath,
      ]
    );

    await conn.query<ResultSetHeader>(
      `INSERT INTO generation_history (user_id, qr_code_id, action, preset_type, title, payload_preview)
       VALUES (?, ?, 'created', ?, ?, ?)`,
      [userId, qrId, presetType, historyTitle(presetType, title), payloadPreview]
    );

    const [createdRows] = await conn.query<QrCodeRow[]>(
      `SELECT id, user_id, title, preset_type, payload, config_json, png_path, svg_path, logo_path, created_at, updated_at
       FROM qr_codes
       WHERE id = ? AND user_id = ?`,
      [qrId, userId]
    );

    const item = formatQrRecord(createdRows[0]);
    await conn.commit();
    savedPaths = null;
    res.status(201).json({
      item,
      count: existing.length + 1,
      limit: config.maxQrCodes,
    });
  } catch {
    await conn.rollback();
    if (savedPaths) {
      await deleteQrFiles([
        savedPaths.pngRelPath,
        savedPaths.svgRelPath,
        savedPaths.logoRelPath,
      ]);
    }
    console.error('[qrcodes] POST failed.');
    res.status(500).json({ error: 'Failed to save QR code.' });
  } finally {
    conn.release();
  }
});

// GET /api/qrcodes/:id/image?format=png|svg
router.get('/:id/image', async (req: Request, res: Response): Promise<void> => {
  const userId = req.user!.uid;
  const qrId = String(req.params.id ?? '');
  const format = req.query.format === 'svg' ? 'svg' : 'png';

  if (!UUID_RE.test(qrId)) {
    res.status(400).json({ error: 'Invalid QR code ID.' });
    return;
  }

  try {
    const db = getPool();
    const [rows] = await db.query<QrCodeRow[]>(
      `SELECT png_path, svg_path FROM qr_codes WHERE id = ? AND user_id = ?`,
      [qrId, userId]
    );

    if (rows.length === 0) {
      res.status(404).json({ error: 'QR code not found.' });
      return;
    }

    const relPath = format === 'svg' ? rows[0].svg_path : rows[0].png_path;
    const buffer = await readQrFile(relPath);

    res.setHeader(
      'Content-Type',
      format === 'svg' ? 'image/svg+xml; charset=utf-8' : 'image/png'
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (format === 'svg') {
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'none'; style-src 'unsafe-inline'; img-src data:"
      );
    }
    res.send(buffer);
  } catch {
    console.error('[qrcodes] GET image failed.');
    res.status(404).json({ error: 'Stored QR code image could not be read.' });
  }
});

// GET /api/qrcodes/:id/download?format=png|svg
router.get('/:id/download', async (req: Request, res: Response): Promise<void> => {
  const userId = req.user!.uid;
  const qrId = String(req.params.id ?? '');
  const format = req.query.format === 'svg' ? 'svg' : 'png';

  if (!UUID_RE.test(qrId)) {
    res.status(400).json({ error: 'Invalid QR code ID.' });
    return;
  }

  try {
    const db = getPool();
    const [rows] = await db.query<QrCodeRow[]>(
      `SELECT id, title, preset_type, payload, png_path, svg_path FROM qr_codes WHERE id = ? AND user_id = ?`,
      [qrId, userId]
    );

    if (rows.length === 0) {
      res.status(404).json({ error: 'QR code not found.' });
      return;
    }

    const qr = rows[0];
    const relPath = format === 'svg' ? qr.svg_path : qr.png_path;
    const buffer = await readQrFile(relPath);

    await db.query(
      `INSERT INTO generation_history (user_id, qr_code_id, action, preset_type, title, payload_preview)
       VALUES (?, ?, 'downloaded', ?, ?, ?)`,
      [userId, qr.id, qr.preset_type, historyTitle(qr.preset_type, qr.title), makePayloadPreview(qr.payload, qr.preset_type)]
    );

    const filename = sanitizeFilename(qr.title, format);
    res.setHeader(
      'Content-Type',
      format === 'svg' ? 'image/svg+xml; charset=utf-8' : 'image/png'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(buffer);
  } catch {
    console.error('[qrcodes] GET download failed.');
    res.status(500).json({ error: 'Failed to download QR code.' });
  }
});

// DELETE /api/qrcodes/:id
router.delete('/:id', async (req: Request, res: Response): Promise<void> => {
  const userId = req.user!.uid;
  const qrId = String(req.params.id ?? '');

  if (!UUID_RE.test(qrId)) {
    res.status(400).json({ error: 'Invalid QR code ID.' });
    return;
  }

  const db = getPool();
  const conn = await db.getConnection();

  try {
    await conn.beginTransaction();
    await conn.query('SELECT id FROM users WHERE id = ? FOR UPDATE', [userId]);

    const [rows] = await conn.query<QrCodeRow[]>(
      `SELECT id, title, preset_type, payload, png_path, svg_path, logo_path
       FROM qr_codes
       WHERE id = ? AND user_id = ?
       FOR UPDATE`,
      [qrId, userId]
    );

    if (rows.length === 0) {
      await conn.rollback();
      res.status(404).json({ error: 'QR code not found.' });
      return;
    }

    const qr = rows[0];

    await conn.query(
      `INSERT INTO generation_history (user_id, qr_code_id, action, preset_type, title, payload_preview)
       VALUES (?, NULL, 'deleted', ?, ?, ?)`,
      [userId, qr.preset_type, historyTitle(qr.preset_type, qr.title), makePayloadPreview(qr.payload, qr.preset_type)]
    );

    await conn.query(`DELETE FROM qr_codes WHERE id = ? AND user_id = ?`, [qrId, userId]);

    const [countRows] = await conn.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS cnt FROM qr_codes WHERE user_id = ?`,
      [userId]
    );

    await conn.commit();

    await deleteQrFiles([qr.png_path, qr.svg_path, qr.logo_path]);

    res.json({
      deleted: true,
      count: Number(countRows[0].cnt ?? 0),
      limit: config.maxQrCodes,
    });
  } catch {
    await conn.rollback();
    console.error('[qrcodes] DELETE failed.');
    res.status(500).json({ error: 'Failed to delete QR code.' });
  } finally {
    conn.release();
  }
});

export default router;
