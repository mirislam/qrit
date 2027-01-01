import { Router, type Request, type Response } from 'express';
import type { RowDataPacket } from 'mysql2/promise';
import { getPool } from '../db.js';

const router = Router();

interface HistoryRow extends RowDataPacket {
  id: number;
  qr_code_id: string | null;
  action: 'created' | 'downloaded' | 'deleted';
  preset_type: string;
  title: string;
  payload_preview: string;
  created_at: Date;
  active_qr_id: string | null;
}

// GET /api/history
router.get('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user!.uid;
    const db = getPool();

    const [rows] = await db.query<HistoryRow[]>(
      `SELECT h.id,
              h.qr_code_id,
              h.action,
              h.preset_type,
              h.title,
              h.payload_preview,
              h.created_at,
              q.id AS active_qr_id
       FROM generation_history h
       LEFT JOIN qr_codes q ON q.id = h.qr_code_id AND q.user_id = h.user_id
       WHERE h.user_id = ?
       ORDER BY h.created_at DESC, h.id DESC
       LIMIT 200`,
      [userId]
    );

    res.json({
      items: rows.map((row) => ({
        id: row.id,
        qrCodeId: row.qr_code_id,
        action: row.action,
        presetType: row.preset_type,
        title: row.preset_type === 'wifi' ? 'Wi-Fi QR' : row.title,
        payloadPreview: row.preset_type === 'wifi' ? 'Network details hidden' : row.payload_preview,
        createdAt: row.created_at,
        canDownload: Boolean(row.active_qr_id),
      })),
    });
  } catch {
    console.error('[history] GET failed.');
    res.status(500).json({ error: 'Failed to load generation history.' });
  }
});

export default router;
