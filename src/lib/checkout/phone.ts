/**
 * Egyptian mobile numbers (05 "AddressForm"): 010, 011, 012 or 015 followed
 * by eight digits, with or without the country code. People type them with
 * spaces, dashes and, on Arabic keyboards, Arabic-Indic digits.
 */
const EGYPT_MOBILE = /^(?:\+?20)?0?(1[0125]\d{8})$/;

const ARABIC_INDIC_ZERO = 0x0660;
const EXTENDED_ARABIC_INDIC_ZERO = 0x06f0;

export function toWesternDigits(input: string): string {
  return input.replace(/[\u0660-\u0669\u06f0-\u06f9]/g, (digit) => {
    const code = digit.charCodeAt(0);
    const zero = code >= EXTENDED_ARABIC_INDIC_ZERO ? EXTENDED_ARABIC_INDIC_ZERO : ARABIC_INDIC_ZERO;
    return String(code - zero);
  });
}

/** Returns the number in E.164 (`+201001234567`), or `null` when it isn't an Egyptian mobile. */
export function normalizeEgyptMobile(input: string): string | null {
  const cleaned = toWesternDigits(input).replace(/[\s\-().]/g, "");
  const match = EGYPT_MOBILE.exec(cleaned);
  return match ? `+20${match[1]}` : null;
}

/** `+201001234567` → `010 0123 4567`, the way the number is written locally. */
export function formatEgyptMobile(e164: string): string {
  const match = /^\+20(1\d)(\d{4})(\d{4})$/.exec(e164);
  return match ? `0${match[1]} ${match[2]} ${match[3]}` : e164;
}
