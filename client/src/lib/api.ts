import { getIdToken } from './firebase';
import type { HistoryEntry, PresetType, QrStyleConfig, SavedQrCode } from '../types';

async function authHeaders(extra?: Record<string, string>): Promise<Record<string, string>> {
  const token = await getIdToken();
  const headers: Record<string, string> = { ...(extra ?? {}) };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function handleJson<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error ?? `Request failed (${res.status})`);
  }
  return data;
}

export interface ListQrCodesResponse {
  items: SavedQrCode[];
  count: number;
  limit: number;
}

export async function listQrCodes(): Promise<ListQrCodesResponse> {
  const res = await fetch('/api/qrcodes', {
    headers: await authHeaders(),
  });
  return handleJson<ListQrCodesResponse>(res);
}

export interface CreateQrCodeInput {
  title: string;
  presetType: PresetType;
  payload: string;
  config: QrStyleConfig;
  pngDataUrl: string;
  svgContent: string;
  logoDataUrl: string | null;
}

export interface CreateQrCodeResponse {
  item: SavedQrCode;
  count: number;
  limit: number;
}

export async function createQrCode(
  input: CreateQrCodeInput,
  uid: string
): Promise<CreateQrCodeResponse> {
  const token = await getIdToken(uid);
  if (!token) throw new Error('Please sign in again to save this design.');
  const res = await fetch('/api/qrcodes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
  return handleJson<CreateQrCodeResponse>(res);
}

export interface DeleteQrCodeResponse {
  deleted: boolean;
  count: number;
  limit: number;
}

export async function deleteQrCode(id: string): Promise<DeleteQrCodeResponse> {
  const res = await fetch(`/api/qrcodes/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: await authHeaders(),
  });
  return handleJson<DeleteQrCodeResponse>(res);
}

export async function fetchQrBlobUrl(
  id: string,
  format: 'png' | 'svg' = 'png'
): Promise<string> {
  const res = await fetch(
    `/api/qrcodes/${encodeURIComponent(id)}/image?format=${format}`,
    {
      headers: await authHeaders(),
    }
  );
  if (!res.ok) {
    throw new Error(`Failed to fetch QR image (${res.status})`);
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export async function downloadQrCode(
  id: string,
  title: string,
  format: 'png' | 'svg'
): Promise<void> {
  const res = await fetch(
    `/api/qrcodes/${encodeURIComponent(id)}/download?format=${format}`,
    {
      headers: await authHeaders(),
    }
  );
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error ?? `Download failed (${res.status})`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const safeBase = title
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

  const link = document.createElement('a');
  link.href = url;
  link.download = `${safeBase || 'qr-code'}.${format}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function listHistory(): Promise<{ items: HistoryEntry[] }> {
  const res = await fetch('/api/history', {
    headers: await authHeaders(),
  });
  return handleJson<{ items: HistoryEntry[] }>(res);
}
