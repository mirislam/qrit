export type PresetType = 'url' | 'text' | 'wifi' | 'email' | 'phone' | 'vcard' | 'sms' | 'whatsapp';
export type DotStyle = 'square' | 'rounded' | 'dots';
export type ErrorCorrectionLevel = 'L' | 'M' | 'Q' | 'H';
export type ActiveTab = 'generator' | 'saved' | 'history';

export interface QrStyleConfig {
  fgColor: string;
  fgGradientEnd: string | null;
  bgColor: string;
  dotStyle: DotStyle;
  errorCorrectionLevel: ErrorCorrectionLevel;
  logoSizeRatio: number; // 0.15 to 0.28
  hasLogo: boolean;
}

export interface SavedQrCode {
  id: string;
  title: string;
  presetType: PresetType;
  payload: string;
  config: Partial<QrStyleConfig>;
  hasLogo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface HistoryEntry {
  id: number;
  qrCodeId: string | null;
  action: 'created' | 'downloaded' | 'deleted';
  presetType: PresetType;
  title: string;
  payloadPreview: string;
  createdAt: string;
  canDownload: boolean;
}

export interface AppUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  isDevBypass?: boolean;
}

export interface ToastMessage {
  id: string;
  tone: 'success' | 'error' | 'info';
  text: string;
}
