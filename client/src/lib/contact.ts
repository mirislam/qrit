export interface Contact {
  name: string;
  organization: string;
  phone: string;
  email: string;
}

function escapeText(value: string): string {
  return value.trim().replace(/([\\,;])/g, '\\$1').replace(/\r\n?|\n/g, '\\n');
}

// RFC 6350 §3.2. Count UTF-8 octets and never split a code point.
function fold(line: string): string {
  const encoder = new TextEncoder();
  let bytes = 0;
  let result = '';
  for (const character of line) {
    const length = encoder.encode(character).length;
    if (bytes + length > 75) {
      result += '\r\n ';
      bytes = 1;
    }
    result += character;
    bytes += length;
  }
  return result;
}

export function contactCard(contact: Contact): string {
  const name = escapeText(contact.name);
  if (!name) return '';
  const lines = ['BEGIN:VCARD', 'VERSION:4.0', 'FN:' + name];
  if (contact.organization.trim()) lines.push('ORG:' + escapeText(contact.organization));
  if (contact.phone.trim()) lines.push('TEL;VALUE=text:' + escapeText(contact.phone));
  if (contact.email.trim()) lines.push('EMAIL:' + escapeText(contact.email));
  lines.push('END:VCARD', '');
  return lines.map(fold).join('\r\n');
}

export function messageDraft(service: 'sms' | 'whatsapp', number: string, body: string): string {
  const phone = number.replace(/[\s.()-]/g, '');
  if (!/^\+[1-9]\d{5,14}$/.test(phone)) return '';
  // Percent encode reserved punctuation left intact by encodeURIComponent.
  const text = encodeURIComponent(body.trim().replace(/[\uD800-\uDFFF]/gu, '\uFFFD'))
    .replace(/[!'()*]/g, char => '%' + char.charCodeAt(0).toString(16).toUpperCase());
  if (service === 'whatsapp') {
    return 'https://wa.me/' + phone.slice(1) + (text ? '?text=' + text : '');
  }
  return 'sms:' + phone + (text ? '?body=' + text : '');
}
