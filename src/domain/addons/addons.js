// الإضافات الاختيارية (optional add-ons), as /v1/dashboard/addons models them:
//   list     GET    ?page, per_page
//   create   POST   multipart: name_ar, name_en (required), description_ar/en, input_placeholder_ar/en,
//                   price_modifier_type (increase | decrease | none, required), price_modifier (>= 0),
//                   input_type (none | text | textarea | number | date | color | select), is_input_required,
//                   input_options[] (required for select), input_max_length (1..2000),
//                   image_file | image_url, is_active, sort_order
//   update   POST   the same fields + _method=PUT      toggle PATCH /{id}/toggle-status      delete DELETE /{id}

export const ADDON_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'];
export const ADDON_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const PRICE_MODIFIER_TYPES = ['none', 'increase', 'decrease'];
export const INPUT_TYPES = ['none', 'text', 'textarea', 'number', 'date', 'color', 'select'];
const TEXT_INPUTS = ['text', 'textarea'];

const text = (value) => (typeof value === 'string' ? value.trim() : '');
const firstText = (...values) => values.map(text).find(Boolean) || '';
const isOn = (value) => !(value === false || value === 0 || value === '0' || value === 'false' || value === null || value === undefined);
const money = (value) => Math.round((Number(value) || 0) * 100) / 100;

const imageOf = (raw) => {
  const candidate = raw.image_url ?? raw.image;
  if (!candidate) return '';
  return typeof candidate === 'string' ? candidate : (candidate.url || candidate.image_url || candidate.path || '');
};

const optionList = (value) => {
  if (Array.isArray(value)) return value.map((item) => (item && typeof item === 'object' ? firstText(item.label, item.value, item.name) : text(String(item ?? '')))).filter(Boolean);
  if (typeof value === 'string' && value.trim()) {
    try { return optionList(JSON.parse(value)); } catch { return value.split(/\r?\n|,/).map(text).filter(Boolean); }
  }
  return [];
};

/** An add-on from the API, with both language names and descriptions. */
export const toAddon = (raw = {}) => {
  const translations = raw.translations || {};
  const plainName = typeof raw.name === 'string' ? raw.name : '';
  const nameAr = firstText(translations.ar?.name, raw.name_ar, raw.name_i18n?.ar, plainName);
  const nameEn = firstText(translations.en?.name, raw.name_en, raw.name_i18n?.en, plainName);
  return {
    ...raw,
    id: raw.id,
    name: firstText(plainName, nameAr, nameEn),
    name_i18n: { ar: nameAr, en: nameEn },
    description_i18n: {
      ar: firstText(translations.ar?.description, raw.description_ar),
      en: firstText(translations.en?.description, raw.description_en),
    },
    placeholder_i18n: {
      ar: firstText(translations.ar?.input_placeholder, raw.input_placeholder_ar),
      en: firstText(translations.en?.input_placeholder, raw.input_placeholder_en),
    },
    image: imageOf(raw),
    price_modifier_type: PRICE_MODIFIER_TYPES.includes(raw.price_modifier_type) ? raw.price_modifier_type : 'none',
    price_modifier: money(raw.price_modifier),
    input_type: INPUT_TYPES.includes(raw.input_type) ? raw.input_type : 'none',
    is_input_required: isOn(raw.is_input_required),
    input_options: optionList(raw.input_options),
    input_max_length: raw.input_max_length ? Number(raw.input_max_length) : null,
    is_active: isOn(raw.is_active ?? true),
    sort_order: Number(raw.sort_order) || 0,
  };
};

export const addonLabel = (addon, lang = 'ar') => {
  const i18n = addon?.name_i18n || {};
  return (lang === 'en' ? firstText(i18n.en, i18n.ar) : firstText(i18n.ar, i18n.en)) || firstText(addon?.name) || (addon?.id ? `#${addon.id}` : '');
};

/** "+10.00", "-5.00" or "" (free), as the list shows the price effect. */
export const priceEffectText = (addon) => {
  const amount = money(addon?.price_modifier);
  if (addon?.price_modifier_type === 'increase' && amount > 0) return `+${amount.toFixed(2)}`;
  if (addon?.price_modifier_type === 'decrease' && amount > 0) return `-${amount.toFixed(2)}`;
  return '';
};

// ---- The form

export const emptyAddonForm = () => ({
  name_ar: '', name_en: '', description_ar: '', description_en: '', input_placeholder_ar: '', input_placeholder_en: '',
  price_modifier_type: 'none', price_modifier: 0, input_type: 'none', is_input_required: false,
  input_options_text: '', input_max_length: '', image: null, remove_image: false, is_active: true, sort_order: 0,
});

export const addonFormFrom = (addon) => ({
  name_ar: addon.name_i18n?.ar || '', name_en: addon.name_i18n?.en || '',
  description_ar: addon.description_i18n?.ar || '', description_en: addon.description_i18n?.en || '',
  input_placeholder_ar: addon.placeholder_i18n?.ar || '', input_placeholder_en: addon.placeholder_i18n?.en || '',
  price_modifier_type: addon.price_modifier_type, price_modifier: addon.price_modifier,
  input_type: addon.input_type, is_input_required: Boolean(addon.is_input_required),
  input_options_text: (addon.input_options || []).join('\n'),
  input_max_length: addon.input_max_length ?? '',
  image: null, remove_image: false, is_active: addon.is_active !== false, sort_order: addon.sort_order || 0,
});

export const parseOptionLines = (value) => [...new Set(String(value || '').split(/\r?\n/).map(text).filter(Boolean))];

/** Field -> reason. An empty object means the form can be sent. */
export const validateAddonForm = (form = {}) => {
  const errors = {};
  if (!text(form.name_ar)) errors.name_ar = 'required';
  if (!text(form.name_en)) errors.name_en = 'required';
  // Each language carries its own limit message (the server caps names at 255, descriptions at 1000, hints at 255).
  if (text(form.name_ar).length > 255) errors.name_ar = errors.name_ar || 'long';
  if (text(form.name_en).length > 255) errors.name_en = errors.name_en || 'long';
  if (text(form.description_ar).length > 1000) errors.description_ar = 'long';
  if (text(form.description_en).length > 1000) errors.description_en = 'long';
  if (text(form.input_placeholder_ar).length > 255) errors.input_placeholder_ar = 'long';
  if (text(form.input_placeholder_en).length > 255) errors.input_placeholder_en = 'long';
  if (['increase', 'decrease'].includes(form.price_modifier_type)) {
    const amount = Number(form.price_modifier);
    if (form.price_modifier === '' || !Number.isFinite(amount) || amount <= 0) errors.price_modifier = 'amount';
  }
  if (form.input_type === 'select' && parseOptionLines(form.input_options_text).length < 1) errors.input_options = 'options';
  if (TEXT_INPUTS.includes(form.input_type) && form.input_max_length !== '' && form.input_max_length !== null) {
    const max = Number(form.input_max_length);
    if (!Number.isInteger(max) || max < 1 || max > 2000) errors.input_max_length = 'range';
  }
  const sort = Number(form.sort_order);
  if (form.sort_order !== '' && form.sort_order !== null && (!Number.isInteger(sort) || sort < 0)) errors.sort_order = 'sort';
  if (form.image) {
    if (!ADDON_IMAGE_TYPES.includes(form.image.type)) errors.image = 'type';
    else if (form.image.size > ADDON_IMAGE_MAX_BYTES) errors.image = 'size';
  }
  return errors;
};

/** The body for create / update. Fields a type does not use are cleared so the server never keeps stale ones. */
export const toAddonPayload = (form = {}, { isEdit = false } = {}) => {
  const priced = ['increase', 'decrease'].includes(form.price_modifier_type);
  const hasInput = form.input_type && form.input_type !== 'none';
  const payload = {
    name_ar: text(form.name_ar),
    name_en: text(form.name_en),
    description_ar: text(form.description_ar) || (isEdit ? null : undefined),
    description_en: text(form.description_en) || (isEdit ? null : undefined),
    price_modifier_type: form.price_modifier_type || 'none',
    price_modifier: priced ? money(form.price_modifier) : 0,
    input_type: form.input_type || 'none',
    is_input_required: hasInput ? Boolean(form.is_input_required) : false,
    input_placeholder_ar: hasInput ? (text(form.input_placeholder_ar) || (isEdit ? null : undefined)) : (isEdit ? null : undefined),
    input_placeholder_en: hasInput ? (text(form.input_placeholder_en) || (isEdit ? null : undefined)) : (isEdit ? null : undefined),
    is_active: Boolean(form.is_active),
    sort_order: Number(form.sort_order) || 0,
  };
  if (form.input_type === 'select') payload.input_options = parseOptionLines(form.input_options_text);
  else if (isEdit) payload.input_options = null; // moved away from "list": the old options must not stay on the server
  const hasMax = TEXT_INPUTS.includes(form.input_type) && form.input_max_length !== '' && form.input_max_length !== null;
  if (hasMax) payload.input_max_length = Number(form.input_max_length);
  else if (isEdit) payload.input_max_length = null; // another type, or the limit was emptied
  // "Remove image": only on update, and never together with a new picture (that one replaces the old).
  if (isEdit && form.remove_image && !form.image) payload.delete_image = true;
  return payload;
};

export const addonStats = (addons = []) => ({
  total: addons.length,
  active: addons.filter((addon) => addon.is_active).length,
  priced: addons.filter((addon) => addon.price_modifier_type !== 'none' && addon.price_modifier > 0).length,
});

export const filterAddons = (addons = [], { search = '', status = '' } = {}) => {
  const query = String(search || '').trim().toLowerCase();
  return addons.filter((addon) => {
    if (status === '1' && !addon.is_active) return false;
    if (status === '0' && addon.is_active) return false;
    if (!query) return true;
    return [addon.name_i18n?.ar, addon.name_i18n?.en, addon.name].filter(Boolean).join(' ').toLowerCase().includes(query);
  });
};

const SERVER_FIELD = { image_file: 'image', image_url: 'image' };

/**
 * A 422 body's `errors` ({ "name_en": ["…"], "input_options.0": ["…"] }) as { field: message } for the form.
 * Fields of the form keep their own key; image_file / image_url land on `image`. Anything else is returned in `other`.
 */
export const addonServerErrors = (raw) => {
  const fields = {};
  const other = [];
  const known = new Set(['name_ar', 'name_en', 'description_ar', 'description_en', 'input_placeholder_ar', 'input_placeholder_en',
    'price_modifier_type', 'price_modifier', 'input_type', 'input_options', 'input_max_length', 'is_input_required', 'is_active', 'sort_order', 'image']);
  if (!raw || typeof raw !== 'object') return { fields, other };
  Object.entries(raw).forEach(([key, value]) => {
    const message = Array.isArray(value) ? value.find((item) => typeof item === 'string' && item.trim()) : (typeof value === 'string' ? value : '');
    if (!message) return;
    const base = key.replace(/\.\d+$/, '');
    const field = SERVER_FIELD[base] || base;
    if (known.has(field)) { if (!fields[field]) fields[field] = message; } else other.push(message);
  });
  return { fields, other };
};
