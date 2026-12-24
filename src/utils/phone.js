import { countries, findCountryByCode, nationalDigits, validatePhoneByCountry } from '../data/countries.js';

/** The country preselected in every phone field (Jordan); customers can pick another one from the list. */
export const DEFAULT_PHONE_COUNTRY = 'JO';

const dialDigits = (c) => c.dialCode.replace('+', '');

/** Splits a stored phone ("+9627…", "009627…", "07…") into { country, national }. */
export const splitPhone = (phone, fallbackCountry = DEFAULT_PHONE_COUNTRY) => {
  const fallback = findCountryByCode(fallbackCountry);
  const raw = String(phone || '').trim();
  let digits = raw.replace(/\D/g, '');
  if (!digits) return { country: fallback.code, national: '' };

  const isInternational = raw.startsWith('+') || digits.startsWith('00');
  if (digits.startsWith('00')) digits = digits.slice(2);

  const matches = (c) => digits.startsWith(dialDigits(c)) && digits.length > dialDigits(c).length;
  const looksInternational = isInternational || (matches(fallback) && digits.length >= dialDigits(fallback).length + 7);
  if (!looksInternational) return { country: fallback.code, national: digits.replace(/^0+/, '') };

  const candidates = countries.filter(matches).sort((a, b) => dialDigits(b).length - dialDigits(a).length);
  const match = (matches(fallback) ? fallback : candidates[0]) || fallback;
  return { country: match.code, national: digits.slice(dialDigits(match).length) };
};

/** "+<dial code><national number>" with any leading trunk zero removed. */
export const joinPhone = (countryCode, national) => {
  const country = findCountryByCode(countryCode);
  const digits = nationalDigits(national, country);
  return country.dialCode + digits.replace(/^0+/, '');
};

/**
 * What is wrong with a whole number ("+962…") by its own country's rules, as a message; '' when it is fine.
 * `allowPlain`: a free or unified number without a country code (800…) is fine too.
 */
export const phoneProblem = (phone, lang = 'ar', { allowPlain = false } = {}) => {
  const raw = String(phone || '').trim();
  if (allowPlain && raw && !/^(\+|00)/.test(raw)) {
    return /^\d{3,15}$/.test(raw.replace(/[\s()-]/g, '')) ? '' : (lang === 'en' ? 'The phone number is not valid' : 'رقم الهاتف غير صالح');
  }
  const { country, national } = splitPhone(raw);
  return validatePhoneByCountry(national, country, lang) || '';
};
