import { COUNTRY_ROWS } from './countriesData.js';

// Example number, shortest and longest national number of the countries customers use most. These also come before the
// smaller territories that share their dial code (+1, +44, +7 ...), so a stored number opens on the main country.
const DETAILS = {
  JO: ['07 9123 4567', 9, 14],
  SA: ['05 1234 5678', 9, 14],
  AE: ['050 123 4567', 9, 13],
  KW: ['9123 4567', 8, 13],
  QA: ['3312 3456', 8, 12],
  OM: ['9123 4567', 8, 12],
  BH: ['3912 3456', 8, 12],
  EG: ['010 1234 5678', 10, 13],
  IQ: ['0770 123 4567', 10, 13],
  PS: ['059 123 4567', 9, 13],
  LB: ['71 123 456', 7, 12],
  SY: ['093 123 4567', 9, 13],
  YE: ['77 123 4567', 9, 13],
  SD: ['091 234 5678', 9, 13],
  LY: ['091 123 4567', 9, 13],
  TN: ['91 234 567', 8, 12],
  DZ: ['0550 12 34 56', 9, 13],
  MA: ['0612 345 678', 9, 13],
  MR: ['45 12 34 56', 8, 12],
  SO: ['61 512 3456', 8, 12],
  DJ: ['77 12 34 56', 8, 12],
  KM: ['321 23 45', 7, 12],
  US: ['202 555 0123', 10, 11],
  CA: ['416 555 0123', 10, 11],
  GB: ['07911 123456', 10, 11],
  DE: ['0151 23456789', 10, 12],
  FR: ['06 12 34 56 78', 9, 10],
  IT: ['312 345 6789', 9, 11],
  ES: ['612 34 56 78', 9, 10],
  TR: ['0501 234 5678', 10, 11],
  RU: ['912 345 6789', 10, 11],
  KZ: ['701 234 5678', 10, 11],
  NL: ['06 12345678', 9, 10],
  BE: ['0471 23 45 67', 9, 10],
  CH: ['078 123 45 67', 9, 10],
  SE: ['070 123 45 67', 9, 10],
  NO: ['412 34 567', 8, 10],
  DK: ['20 12 34 56', 8, 10],
  FI: ['040 1234567', 8, 10],
  AT: ['0664 1234567', 10, 12],
  GR: ['691 234 5678', 10, 11],
  PT: ['912 345 678', 9, 10],
  IE: ['083 123 4567', 9, 10],
  PL: ['512 345 678', 9, 10],
  RO: ['0712 345 678', 9, 10],
  UA: ['050 123 4567', 9, 10],
  IN: ['98123 45678', 10, 11],
  PK: ['0300 1234567', 10, 11],
  BD: ['01712 345678', 10, 11],
  CN: ['138 1234 5678', 11, 12],
  JP: ['090 1234 5678', 10, 11],
  KR: ['010 1234 5678', 10, 11],
  MY: ['012 345 6789', 9, 10],
  SG: ['8123 4567', 8, 10],
  ID: ['0812 3456 789', 9, 12],
  PH: ['0917 123 4567', 10, 11],
  TH: ['081 234 5678', 9, 10],
  VN: ['091 234 5678', 9, 10],
  AU: ['0412 345 678', 9, 10],
  NZ: ['021 123 4567', 8, 10],
  BR: ['11 91234 5678', 10, 11],
  AR: ['11 1234 5678', 10, 12],
  MX: ['55 1234 5678', 10, 11],
  ZA: ['083 123 4567', 9, 10],
  NG: ['0802 123 4567', 10, 11],
  KE: ['0712 345 678', 9, 10],
};

const flagOf = (code) => String.fromCodePoint(...[...code].map((letter) => 0x1f1e6 + letter.charCodeAt(0) - 65));

// CW and RE have no details of their own but are the main country of a shared dial code (+599, +262).
const order = [...Object.keys(DETAILS), 'CW', 'RE'];
const rank = (code) => (order.includes(code) ? order.indexOf(code) : order.length);

/** Every country of the world: Jordan first (the home market), the Arab countries, then the rest. */
export const countries = [...COUNTRY_ROWS]
  .sort((a, b) => rank(a[0]) - rank(b[0]))
  .map(([code, dial, nameAr, nameEn]) => {
    const [placeholder, minLength, maxLength] = DETAILS[code] || ['123 456 789', 4, 15];
    return { code, dialCode: `+${dial}`, flag: flagOf(code), nameAr, nameEn, placeholder, minLength, maxLength };
  });

/** The list a country picker shows: the first nine (home market and neighbours) on top, then by name in that language. */
export const countryOptions = (lang = 'ar') => {
  const name = (country) => (lang === 'en' ? country.nameEn : country.nameAr);
  const top = countries.slice(0, 9);
  const rest = countries.slice(9).sort((a, b) => name(a).localeCompare(name(b), lang));
  return [...top, ...rest].map((country) => ({ ...country, label: `${name(country)} (${country.dialCode}) ${country.flag}` }));
};

// Helper to find a country by code
export function findCountryByCode(code) {
  if (!code) return countries[0]; // Default to Jordan
  return countries.find(c => c.code.toUpperCase() === code.toUpperCase()) || countries[0];
}

/**
 * The digits after the dial code. The code is taken off when it was really typed: with + or 00 before it, or when what
 * is left is still a full number of that country. Many local numbers begin with the same digits (an Indian 91xxxxxxxx).
 */
export function nationalDigits(phone, country) {
  const raw = String(phone ?? '').trim();
  const dial = country.dialCode.replace('+', '');
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('00' + dial)) return digits.slice(2 + dial.length);
  if (!digits.startsWith(dial)) return digits;
  const rest = digits.slice(dial.length);
  return raw.startsWith('+') || rest.length >= (DETAILS[country.code] ? country.minLength : 9) ? rest : digits;
}

// Validator for phone numbers by country
export function validatePhoneByCountry(phone, countryCode, lang = 'ar') {
  const country = findCountryByCode(countryCode);
  const cleaned = nationalDigits(phone, country);
  const isEn = lang === 'en';

  if (!cleaned) {
    return isEn ? 'Phone number is required' : 'رقم الهاتف مطلوب';
  }

  const numberDigits = cleaned;

  // Specific rules
  if (country.code === 'JO') {
    if (numberDigits.startsWith('07')) {
      if (numberDigits.length !== 10) return isEn ? 'Jordanian local phone number must be 10 digits starting with 07' : 'رقم الهاتف المحلي للأردن يجب أن يكون 10 أرقام ويبدأ بـ 07';
      return null;
    }
    if (numberDigits.startsWith('7')) {
      if (numberDigits.length !== 9) return isEn ? 'Jordanian phone number must be 9 digits starting with 7' : 'رقم الهاتف للأردن يجب أن يكون 9 أرقام ويبدأ بـ 7';
      return null;
    }
    // A landline without its first zero (6 465 1234), as it reads after +962
    if (/^[2-6]\d{7}$/.test(numberDigits)) return null;
    if (!/^\d{9,10}$/.test(numberDigits)) return isEn ? 'Invalid Jordanian phone number (e.g. 0791234567)' : 'رقم الهاتف الأردني غير صالح (مثال: 0791234567)';
    return null;
  }

  if (country.code === 'SA') {
    if (numberDigits.startsWith('05')) {
      if (numberDigits.length !== 10) return isEn ? 'Saudi local phone number must be 10 digits starting with 05' : 'رقم الهاتف المحلي للسعودية يجب أن يكون 10 أرقام ويبدأ بـ 05';
      return null;
    }
    if (numberDigits.startsWith('5')) {
      if (numberDigits.length !== 9) return isEn ? 'Saudi phone number must be 9 digits starting with 5' : 'رقم الهاتف للسعودية يجب أن يكون 9 أرقام ويبدأ بـ 5';
      return null;
    }
    if (!/^\d{9,10}$/.test(numberDigits)) return isEn ? 'Invalid Saudi phone number (e.g. 0512345678)' : 'رقم الهاتف السعودي غير صالح (مثال: 0512345678)';
    return null;
  }

  if (country.code === 'AE') {
    if (numberDigits.startsWith('05')) {
      if (numberDigits.length !== 10) return isEn ? 'UAE phone number must be 10 digits starting with 05' : 'رقم الهاتف في الإمارات يجب أن يكون 10 أرقام ويبدأ بـ 05';
      return null;
    }
    if (numberDigits.startsWith('5')) {
      if (numberDigits.length !== 9) return isEn ? 'UAE phone number must be 9 digits starting with 5' : 'رقم الهاتف في الإمارات يجب أن يكون 9 أرقام ويبدأ بـ 5';
      return null;
    }
    if (!/^\d{7,10}$/.test(numberDigits)) return isEn ? 'Invalid UAE phone number' : 'رقم الهاتف الإماراتي غير صالح';
    return null;
  }

  if (country.code === 'KW') {
    if (numberDigits.length !== 8) return isEn ? 'Kuwaiti phone number must be 8 digits' : 'رقم الهاتف الكويتي يجب أن يتكون من 8 أرقام';
    return null;
  }

  if (country.code === 'EG') {
    if (numberDigits.startsWith('01')) {
      if (numberDigits.length !== 11) return isEn ? 'Egyptian phone number must be 11 digits starting with 01' : 'رقم الهاتف المصري يجب أن يكون 11 رقماً ويبدأ بـ 01';
      return null;
    }
    if (numberDigits.startsWith('1')) {
      if (numberDigits.length !== 10) return isEn ? 'Egyptian phone number must be 10 digits starting with 1' : 'رقم الهاتف المصري يجب أن يكون 10 أرقام ويبدأ بـ 1';
      return null;
    }
    if (!/^\d{8,11}$/.test(numberDigits)) return isEn ? 'Invalid Egyptian phone number' : 'رقم الهاتف المصري غير صالح';
    return null;
  }

  // Universal Validation Rule for all other world countries
  if (!/^\d+$/.test(numberDigits) || numberDigits.length < Math.min(7, country.minLength) || numberDigits.length > 15) {
    const cName = isEn ? country.nameEn : country.nameAr;
    return isEn ? `Invalid phone number for ${cName} (must be ${country.minLength} to ${country.maxLength} digits)` : `رقم الهاتف غير صالح لـ ${country.nameAr} (يجب أن يتكون من ${country.minLength} إلى ${country.maxLength} أرقام)`;
  }

  return null;
}
