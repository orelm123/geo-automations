import { getLocales } from 'expo-localization';

// Country calling codes for turning local numbers (e.g. 050-123-4567) into
// international ones (972501234567), which WhatsApp links need.
const CALLING_CODES: Record<string, string> = {
  IL: '972', PS: '970', US: '1', CA: '1', GB: '44', IE: '353', FR: '33', DE: '49', ES: '34', IT: '39',
  PT: '351', NL: '31', BE: '32', CH: '41', AT: '43', SE: '46', NO: '47', DK: '45', FI: '358', PL: '48',
  RU: '7', UA: '380', BY: '375', KZ: '7', GE: '995', AM: '374', AZ: '994', TR: '90', GR: '30', CY: '357',
  RO: '40', BG: '359', HU: '36', CZ: '420', SK: '421', HR: '385', RS: '381', EG: '20', JO: '962', LB: '961',
  AE: '971', SA: '966', QA: '974', KW: '965', BH: '973', OM: '968', MA: '212', TN: '216', DZ: '213', ZA: '27',
  IN: '91', CN: '86', JP: '81', KR: '82', AU: '61', NZ: '64', BR: '55', AR: '54', MX: '52', CO: '57',
  CL: '56', PE: '51', VE: '58', ET: '251', TH: '66', PH: '63', SG: '65', MY: '60', ID: '62', VN: '84',
};

export function regionCallingCode(): string | null {
  for (const l of getLocales()) {
    const code = l.regionCode ? CALLING_CODES[l.regionCode.toUpperCase()] : undefined;
    if (code) return code;
  }
  return null;
}

/** Digits only, in international form without "+", e.g. 972501234567. */
export function toInternational(phone: string, callingCode = regionCallingCode()): string {
  const trimmed = phone.trim();
  const digits = trimmed.replace(/[^\d]/g, '');
  if (trimmed.startsWith('+')) return digits;
  if (digits.startsWith('00')) return digits.slice(2);
  if (callingCode && digits.startsWith('0')) return callingCode + digits.replace(/^0+/, '');
  if (callingCode && callingCode === '1' && digits.length === 10) return '1' + digits;
  return digits;
}

export function looksLikePhone(value: string): boolean {
  return value.replace(/[^\d]/g, '').length >= 6;
}

export function looksLikeEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}
