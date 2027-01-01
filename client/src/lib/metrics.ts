import type { PresetType } from '../types';

type EventName = 'tool_view' | 'generate_success' | 'generate_failure' | 'export_initiated'
  | 'save_intent' | 'sign_in_success' | 'save_success';

const enabled = import.meta.env.VITE_USAGE_METRICS === 'true';
const key = 'qr-it-usage-opt-in';
const tools = new Set(['url', 'text', 'email', 'phone', 'vcard', 'sms', 'whatsapp']);
const seen = new Set<string>();

function consent() {
  try {
    return localStorage.getItem(key) === 'yes';
  } catch {
    return false;
  }
}

export function setupMetrics() {
  if (!enabled || navigator.doNotTrack === '1' ||
      ('globalPrivacyControl' in navigator && navigator.globalPrivacyControl)) return;
  const footer = document.querySelector('footer');
  if (!footer) return;
  const label = document.createElement('label');
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.checked = consent();
  box.onchange = () => {
    try {
      if (box.checked) localStorage.setItem(key, 'yes');
      else localStorage.removeItem(key);
    } catch {
      box.checked = false;
    }
  };
  box.id = 'usage-metrics';
  label.append(box, ' Share optional tool usage counts');
  footer.append(label);
}

// No arbitrary properties, referrers, URLs, account identifiers or draft data.
// A separate same-origin collector is optional. The QR API has no guest writes.
export function metric(event: EventName, preset?: PresetType, format?: 'png' | 'svg') {
  if (!enabled || !document.querySelector('#usage-metrics:checked') || !consent()) return;
  if (preset && !tools.has(preset)) return;
  if (document.getElementById('root')?.dataset.preset === 'wifi') return;
  if (event === 'tool_view' || event.startsWith('generate_')) {
    const id = event + '-' + preset;
    if (seen.has(id)) return;
    seen.add(id);
  }
  void fetch('/metrics/qr-it', {
    method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
    headers: { 'Content-Type': 'application/json' }, keepalive: true,
    body: JSON.stringify({ event, preset, format }),
  }).catch(() => {});
}
