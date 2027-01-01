import type { PresetInputs } from '../lib/qrGenerator';

type Props = {
  preset: 'vcard' | 'sms' | 'whatsapp';
  inputs: PresetInputs;
  update: (changes: Partial<PresetInputs>) => void;
};

const field = 'mt-1.5 block w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm font-normal focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20';

const contactFields = [
  ['name', 'Full name', 'text'],
  ['organization', 'Organization', 'text'],
  ['phone', 'Contact phone', 'tel'],
  ['email', 'Contact email', 'email'],
] as const;

export function ContactFields({ preset, inputs, update }: Props) {
  if (preset !== 'vcard') {
    return (
      <div className="space-y-4 text-xs font-semibold">
        <label className="block">
          {preset === 'whatsapp' ? 'WhatsApp' : 'Recipient'} number with country code
          <input id={preset + '-number'} className={field} type="tel" maxLength={32} placeholder="+1 555 010 1234"
            value={inputs[preset].number} onChange={e => update({ [preset]: { ...inputs[preset], number: e.target.value } })} />
        </label>
        <label className="block">
          Message (optional)
          <textarea id={preset + '-message'} className={field} rows={3} maxLength={1000}
            value={inputs[preset].body} onChange={e => update({ [preset]: { ...inputs[preset], body: e.target.value } })} />
        </label>
        <p className="font-normal text-[var(--text-secondary)]">Use + followed by the country code and number. Scanning opens a draft on compatible phones.</p>
      </div>
    );
  }
  return (
    <div className="grid gap-3.5 text-xs font-semibold sm:grid-cols-2">
      {contactFields.map(([key, label, type]) => (
        <label key={key}>
          {label}{key !== 'name' && ' (optional)'}
          <input id={'contact-' + key} type={type} className={field} maxLength={160}
            value={inputs.contact[key]} onChange={e => update({ contact: { ...inputs.contact, [key]: e.target.value } })} />
        </label>
      ))}
      <p className="font-normal text-[var(--text-secondary)] sm:col-span-2">Anyone with this QR code can read the contact details.</p>
    </div>
  );
}
