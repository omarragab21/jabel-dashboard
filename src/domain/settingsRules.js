import { phoneProblem } from '../utils/phone.js';

// What each settings field must hold. The star beside a field and the check on Save both come from this list, so a
// starred field can never be saved empty, and a field without a star never blocks the save.

export const FIELD_RULES = Object.freeze({
  general: [
    { field: 'site_name', key: 'site_name_ar', required: true, label: ['اسم المتجر بالعربي', 'Store name in Arabic'] },
  ],
  commerce: [
    { field: 'free_delivery_threshold', type: 'number', label: ['حد التوصيل المجاني', 'Free delivery threshold'] },
    { field: 'shipping_cost', type: 'number', required: true, label: ['سعر الشحن', 'Shipping cost'] },
    { field: 'tax_rate', type: 'number', max: 100, required: true, label: ['نسبة الضريبة', 'Tax rate'] },
  ],
  contact: [
    { field: 'support_phone', type: 'phone', required: true, label: ['رقم الهاتف الأساسي', 'Main phone number'] },
    { field: 'support_phone_secondary', type: 'phone', label: ['رقم الهاتف الثانوي', 'Second phone number'] },
    { field: 'email', type: 'email', required: true, label: ['البريد الإلكتروني الأساسي', 'Main email'] },
    { field: 'support_email', type: 'email', label: ['البريد الإلكتروني الثانوي', 'Second email'] },
  ],
  location: [
    { field: 'address', key: 'address_ar', required: true, label: ['العنوان بالعربي', 'Address in Arabic'] },
  ],
  branding: [
    { field: 'logo', required: true, label: ['الشعار الرئيسي', 'Main logo'] },
  ],
});

const RULES = Object.values(FIELD_RULES).flat();
export const isRequiredSetting = (field) => Boolean(RULES.find((rule) => rule.field === field)?.required);

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const digits = (value) => value.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace('٫', '.');
const isEmpty = (value) => value === null || value === undefined || (typeof value === 'string' && !value.trim());

const problem = (rule, raw) => {
  const [ar, en] = rule.label;
  if (isEmpty(raw)) return rule.required ? [`${ar} مطلوب`, `${en} is required`] : null;
  const value = String(raw).trim();
  if (rule.type === 'email' && !EMAIL.test(value)) return [`${ar} غير صحيح`, `${en} is not valid`];
  if (rule.type === 'phone') {
    const message = phoneProblem(value, 'ar', { allowPlain: true });
    return message ? [message, phoneProblem(value, 'en', { allowPlain: true })] : null;
  }
  if (rule.type === 'number') {
    const number = Number(digits(value));
    if (!Number.isFinite(number) || number < 0 || (rule.max !== undefined && number > rule.max)) {
      return rule.max === undefined
        ? [`${ar}: اكتب رقمًا من صفر فأكثر`, `${en}: enter a number, zero or more`]
        : [`${ar}: اكتب رقمًا من 0 إلى ${rule.max}`, `${en}: enter a number from 0 to ${rule.max}`];
    }
  }
  return null;
};

/** { field: [Arabic message, English message] } for everything on this page that stops the save. */
export const settingsProblems = (section, settings = {}) => Object.fromEntries(
  (FIELD_RULES[section] || [])
    .map((rule) => [rule.field, problem(rule, settings[rule.key || rule.field])])
    .filter(([, message]) => message),
);

// ---- Optional fields that can be switched off --------------------------------------------------------------------
// The names are saved, comma separated, in one setting. The website (domain/site/contactDetails.js) and the app
// (core/appearance/hidden_settings.dart) then treat those fields as empty. A required field is never in this list.
export const HIDDEN_FIELDS_KEY = 'hidden_settings';
export const HIDEABLE_FIELDS = Object.freeze([
  'support_phone_secondary', 'support_email', 'site_description', 'working_hours', 'friday_hours',
  'whatsapp', 'facebook', 'instagram', 'x_twitter', 'linkedin', 'youtube', 'snapchat', 'tiktok',
]);

export const parseHidden = (value) => String(value ?? '').split(',').map((name) => name.trim()).filter((name) => HIDEABLE_FIELDS.includes(name));
export const isHidden = (value, field) => parseHidden(value).includes(field);
export const withHidden = (value, field, hidden) => {
  const names = parseHidden(value).filter((name) => name !== field);
  return (hidden && HIDEABLE_FIELDS.includes(field) ? [...names, field] : names).join(',');
};
