import { hasText } from '../../utils/bilingualText.js';
import { brandIdForPayload } from '../brands/brands.js';
const firstText = (...values) => values.find((value) => value !== undefined && value !== null && String(value).trim() !== '') ?? '';

// Long-text fields come back as arrays of lines; the form keeps one point per line, so join with
// newlines (String(array) would glue the points together with commas into a single point).
const textValue = (value) => (Array.isArray(value) ? value.map((line) => String(line ?? '').trim()).filter(Boolean).join('\n') : value);
const firstLines = (...values) => firstText(...values.map(textValue));

const localized = (translations, key, fallback = '') => firstText(
  translations?.ar?.[key],
  translations?.en?.[key],
  fallback,
);

// The API returns long-text fields either as arrays of lines or as plain strings.
export const toLines = (value) => (Array.isArray(value) ? value : String(value ?? '').split('\n')).map((line) => String(line));

// A product's `category` is a mapped object after toProduct(); views need a display name.
export const categoryName = (category) => {
  if (!category || typeof category !== 'object') return category;
  // Shown in the dashboard language; the other language only fills in when it is missing.
  const english = typeof localStorage !== 'undefined' && localStorage.getItem('lang') === 'en';
  const ar = [category.name_i18n?.ar, category.translations?.ar?.name, category.name_ar];
  const en = [category.name_i18n?.en, category.translations?.en?.name, category.name_en];
  return firstText(...(english ? [...en, ...ar] : [...ar, ...en]), category.name);
};

// Search the complete bilingual category record, not only the current display
// language. Common Arabic variants should not make a valid search miss.
export const normalizeCatalogSearchText = (value) => String(value ?? '')
  .normalize('NFKC')
  .toLocaleLowerCase('ar')
  .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
  .replace(/[إأآ]/g, 'ا')
  .replace(/ـ/g, '')
  .trim();

export const categoryMatchesSearch = (category = {}, query = '') => {
  const normalizedQuery = normalizeCatalogSearchText(query);
  if (!normalizedQuery) return true;

  const fields = [
    category.name,
    category.name_i18n?.ar,
    category.name_i18n?.en,
    category.description,
    category.description_i18n?.ar,
    category.description_i18n?.en,
    category.translations?.ar?.name,
    category.translations?.en?.name,
    category.translations?.ar?.description,
    category.translations?.en?.description,
  ];

  return fields.some((field) => normalizeCatalogSearchText(field).includes(normalizedQuery));
};

// The products endpoint can return the relationship as an object, a name, or
// only as category_id. Resolve all of those shapes before the table falls back
// to "غير محدد". `categories` may contain parent categories with `subchildren`.
export const productCategoryName = (product = {}, categories = []) => {
  const directName = categoryName(product.category);
  if (directName !== undefined && directName !== null && String(directName).trim() !== '' && !/^\d+$/.test(String(directName))) {
    return directName;
  }

  const categoryId = product.subcategory_id ?? product.category_id ?? product.category?.id;
  const allCategories = categories.flatMap((category) => [category, ...(category.subchildren || [])]);
  const matched = allCategories.find((category) => Number(category.id) === Number(categoryId));
  return categoryName(matched) || product.category_name || product.subcategory_name || '';
};

const unwrap = (payload) => payload?.data ?? payload;

export const toCategory = (raw = {}) => {
  const item = { ...raw };
  const translations = raw.translations || {};
  const nameAr = firstText(translations.ar?.name, raw.name_ar, raw.name);
  const nameEn = firstText(translations.en?.name, raw.name_en, raw.name);
  const descriptionAr = firstText(translations.ar?.description, raw.description_ar, raw.description);
  const descriptionEn = firstText(translations.en?.description, raw.description_en, raw.description);
  const parent = raw.parent ? toCategory(raw.parent) : null;

  return {
    ...item,
    name: firstText(raw.name, nameAr, nameEn),
    name_i18n: { ar: nameAr, en: nameEn },
    description_i18n: { ar: descriptionAr, en: descriptionEn },
    image: firstText(raw.image_url, raw.image),
    products_count: Number(raw.products_count ?? raw.productsCount ?? 0),
    is_active: raw.is_active !== false && raw.is_active !== 0,
    parent,
    sub_categories: Array.isArray(raw.sub_categories) ? raw.sub_categories.map(toCategory) : [],
  };
};

// The image flagged is_primary goes first; with no flag (e.g. the primary was deleted) the first image stays the primary one.
const primaryFirst = (images) => {
  const list = Array.isArray(images) ? images : [];
  const idx = list.findIndex((image) => image && typeof image === 'object' && image.is_primary);
  return idx > 0 ? [list[idx], ...list.slice(0, idx), ...list.slice(idx + 1)] : list;
};

export const toProduct = (raw = {}) => {
  const translations = raw.translations || {};
  const category = raw.category && typeof raw.category === 'object'
    ? toCategory(raw.category)
    : raw.category;
  const nameAr = firstText(translations.ar?.name, raw.name_ar, raw.name);
  const nameEn = firstText(translations.en?.name, raw.name_en, raw.name);
  const descriptionAr = firstLines(translations.ar?.product_description, translations.en?.product_description, raw.description_ar, raw.description);
  const descriptionEn = firstLines(translations.en?.product_description, raw.description_en, raw.description);
  const featuresAr = firstLines(translations.ar?.key_features, raw.features_ar, raw.features);
  const featuresEn = firstLines(translations.en?.key_features, raw.features_en, raw.features);
  const tipsAr = firstLines(translations.ar?.tips, raw.tips_ar, raw.tips);
  const tipsEn = firstLines(translations.en?.tips, raw.tips_en, raw.tips);
  const shippingAr = firstLines(translations.ar?.shipping_info, raw.shipping_info_ar, raw.shipping_info);
  const shippingEn = firstLines(translations.en?.shipping_info, raw.shipping_info_en, raw.shipping_info);

  return {
    ...raw,
    name: firstText(raw.name, nameAr, nameEn),
    name_i18n: { ar: nameAr, en: nameEn },
    description_i18n: { ar: descriptionAr, en: descriptionEn },
    features_i18n: { ar: featuresAr, en: featuresEn },
    tips_i18n: { ar: tipsAr, en: tipsEn },
    shipping_info_i18n: { ar: shippingAr, en: shippingEn },
    category,
    category_id: raw.subcategory_id ?? raw.category_id ?? category?.id,
    // The brand the product is linked to (null when it has none).
    brand_id: raw.brand_id ?? (raw.brand && typeof raw.brand === 'object' ? raw.brand.id : null) ?? null,
    stock: raw.number ?? raw.quantity ?? raw.stock,
    quantity: raw.number ?? raw.quantity ?? raw.stock,
    status: raw.is_active === false || raw.is_active === 0 ? 'inactive' : 'active',
    discount: raw.discount_percentage ?? raw.discount ?? 0,
    images: Array.isArray(raw.images)
      ? primaryFirst(raw.images).map((image) => typeof image === 'string' ? image : (image.image_url || image.url || image.image)).filter(Boolean)
      : [],
    // url -> image id, so the form can ask the API to delete an image the admin removed
    image_ids: Array.isArray(raw.images)
      ? Object.fromEntries(primaryFirst(raw.images).filter((image) => image && typeof image === 'object' && image.id != null).map((image) => [image.image_url || image.url || image.image, image.id]))
      : {},
  };
};

export const toAttribute = (raw = {}) => {
  const translations = raw.translations || {};
  const name = firstText(raw.name, translations.en?.name, translations.ar?.name);
  const label = firstText(raw.label, translations.ar?.name, translations.en?.name, name);
  // An explicit backend type always wins; the name heuristic only applies to legacy payloads without a type.
  const isColor = raw.type === 'color' || raw.type === 'color_swatch'
    || (!raw.type && /color|لون|ألوان|الوان/i.test(`${name} ${label}`));
  const options = Array.isArray(raw.options)
    ? raw.options
    : (Array.isArray(raw.values) ? raw.values : (Array.isArray(raw.values_list) ? raw.values_list : []));

  return {
    ...raw,
    name,
    label,
    type: isColor ? 'color' : (raw.type || 'select'),
    is_active: raw.is_active !== false && raw.is_active !== 0,
    values: options.map((option, index) => {
      const optionTranslations = option?.translations || {};
      const optionParts = typeof option === 'string' ? option.split('|') : [];
      const nameAr = typeof option === 'string'
        ? optionParts[0]?.trim()
        : firstText(
          option.name_ar,
          optionTranslations.ar?.name,
          optionTranslations.ar?.label,
          option.label_ar,
          option.name,
          option.label,
        );
      const nameEn = typeof option === 'string'
        ? optionParts[0]?.trim()
        : firstText(
          option.name_en,
          optionTranslations.en?.name,
          optionTranslations.en?.label,
          option.label_en,
          option.name,
          option.label,
        );
      const optionName = firstText(nameAr, nameEn);
      const valueCode = typeof option === 'string' ? optionParts[1] : option?.value_code;
      return {
        ...(typeof option === 'object' ? option : {}),
        id: option?.id ?? `${optionName}-${index}`,
        name_ar: nameAr,
        name_en: nameEn,
        label: optionName,
        name: optionName,
        color: valueCode || option?.color || option?.hex || null,
        is_active: option?.is_active !== false && option?.is_active !== 0,
      };
    }).filter((option) => option.label),
  };
};

// A code/offer whose max_uses is used up is no longer valid on the store,
// so the Admin must not keep showing it as active.
const isUsageExhausted = (raw) => {
  const maxUses = Number(raw.max_uses);
  if (raw.max_uses == null || raw.max_uses === '' || !Number.isFinite(maxUses) || maxUses <= 0) return false;
  return Number(raw.used_count ?? raw.total_uses ?? 0) >= maxUses;
};

const statusForPromotion = (raw) => {
  if (raw.is_active === false || raw.is_active === 0) return 'paused';
  const now = Date.now();
  const start = raw.start_date ? Date.parse(raw.start_date) : NaN;
  const end = raw.end_date ? Date.parse(raw.end_date) : NaN;
  if (Number.isFinite(start) && now < start) return 'scheduled';
  if (Number.isFinite(end) && now > end) return 'expired';
  if (isUsageExhausted(raw)) return 'expired';
  // The backend's own validity flag wins over the dates above.
  if (raw.is_valid_now === false || raw.is_valid === false) return 'expired';
  return 'active';
};

export const toDiscountCode = (raw = {}) => {
  const translations = raw.translations || {};
  return {
    ...raw,
    name_i18n: {
      ar: firstText(translations.ar?.name, raw.name_ar, raw.name),
      en: firstText(translations.en?.name, raw.name_en, raw.name),
    },
    description_i18n: {
      ar: firstText(translations.ar?.description, raw.description_ar, raw.description),
      en: firstText(translations.en?.description, raw.description_en, raw.description),
    },
    status: statusForPromotion(raw),
    total_uses: Number(raw.total_uses ?? raw.used_count ?? 0),
    max_uses: raw.max_uses ?? null,
    usage_percentage: Number(raw.usage_percentage ?? (raw.max_uses ? Math.min(100, (Number(raw.used_count ?? 0) / Number(raw.max_uses)) * 100) : 0)),
    is_active: raw.is_active !== false && raw.is_active !== 0,
    selected_categories: raw.selected_categories || [],
    selected_products: raw.selected_products || [],
  };
};

export const listFromResponse = (payload) => {
  const body = unwrap(payload);
  if (Array.isArray(body)) return body;
  if (Array.isArray(body?.data)) return body.data;
  if (Array.isArray(body?.items)) return body.items;
  return [];
};

export const dataFromResponse = (payload) => unwrap(payload);

export const toCategoryPayload = (form) => ({
  name_en: String(form.name_en || '').trim(),
  name_ar: String(form.name_ar || '').trim(),
  description_en: String(form.description_en || '').trim(),
  description_ar: String(form.description_ar || '').trim(),
  parent_id: form.parent_id || undefined,
  // Hex colour of the category (#rrggbb); left blank it is sent empty so the API clears it.
  color: /^#[0-9a-f]{6}$/i.test(String(form.color || '').trim()) ? String(form.color).trim() : '',
  is_active: form.is_active === false ? 0 : 1,
  sort_order: Number.isFinite(Number(form.sort_order)) ? Number(form.sort_order) : 0,
});

export const PRODUCT_IMAGE_REQUIRED_MESSAGE = 'أضف صورة واحدة على الأقل للمنتج';

// Shown in place of a product or category that has no image (or whose image fails to load): the Tijara «T» mark.
export const PRODUCT_IMAGE_PLACEHOLDER = '/brand/tijara-icon-light.svg';

// Every product must keep at least one image, on add, duplicate and edit alike. Images already
// saved on the product and freshly staged uploads both count. Returns an error message, or '' when fine.
export const validateProductImages = (form = {}) => {
  const staged = Array.isArray(form.new_images) ? form.new_images.filter(Boolean).length : 0;
  const saved = Array.isArray(form.existing_images) ? form.existing_images.filter(Boolean).length : 0;
  return staged + saved > 0 ? '' : PRODUCT_IMAGE_REQUIRED_MESSAGE;
};

// The API takes these long texts as one string (one point per line), not as an array of lines.
const pointLines = (value) => String(value || '').split('\n').map((line) => line.trim()).filter(Boolean).join('\n');

export const toProductPayload = (form) => ({
  name_en: String(form.name_en || '').trim(),
  name_ar: String(form.name_ar || '').trim(),
  category_id: form.subcategory_id || form.category_id || '',
  // The brand is optional. A blank value detaches it (multipart cannot carry null; the API reads blank as null).
  brand_id: brandIdForPayload(form.brand_id) ?? '',
  price: form.price,
  number: form.quantity,
  is_active: form.is_active === false ? 0 : 1,
  is_featured: form.is_featured ? 1 : 0,
  // Products carry no discount of their own any more: discounts come from bundles (الباقات). Always sent
  // blank, which clears any discount a product still has.
  discount_percentage: '',
  product_description_en: pointLines(form.description_en),
  product_description_ar: pointLines(form.description_ar),
  key_features_en: pointLines(form.features_en),
  key_features_ar: pointLines(form.features_ar),
  tips_en: pointLines(form.tips_en),
  tips_ar: pointLines(form.tips_ar),
  shipping_info_en: pointLines(form.shipping_info_en),
  shipping_info_ar: pointLines(form.shipping_info_ar),
});

// Blank / missing optional numbers must reach the API as null, never NaN.
const optionalNumber = (value) => (value === '' || value === null || value === undefined || Number.isNaN(Number(value)) ? null : Number(value));

const orderField = (value) => (value === undefined || value === null || value === '' || !Number.isFinite(Number(value)) ? {} : { sort_order: Number(value) });

export const toDiscountPayload = (form) => ({
  code: String(form.code || '').trim(),
  // A code either follows a saved discount rule (discount_id) or carries its own type and value.
  ...(form.discount_id ? { discount_id: Number(form.discount_id) } : {
    ...('discount_id' in form ? { discount_id: null } : {}),
    type: form.type || 'percentage',
    value: Number(form.value || 0),
  }),
  minimum_amount: optionalNumber(form.min_order_value ?? form.minimum_amount),
  // The cap only applies to percentage codes; a value left over after switching
  // the type to fixed would otherwise cap the fixed discount on the store.
  max_discount: (form.type || 'percentage') === 'percentage' ? optionalNumber(form.max_discount) : null,
  max_uses: optionalNumber(form.max_uses),
  start_date: form.start_date ? `${form.start_date} 00:00:00` : null,
  end_date: form.no_end_date || !form.end_date ? null : `${form.end_date} 23:59:59`,
  is_active: Boolean(form.is_active),
  is_public: form.is_public !== false && form.is_public !== 0,
  can_combine_with_offers: Boolean(form.can_combine_with_offers),
  name_en: String(form.name_en || '').trim(),
  name_ar: String(form.name_ar || '').trim(),
  description_en: String(form.description_en || '').trim(),
  description_ar: String(form.description_ar || '').trim(),
  // Position in the list (drag and drop). Sent only when the code already has one, so editing keeps it.
  ...orderField(form.sort_order),
});

export const toAttributePayload = (form) => {
  const payload = {
    // Tijara accepts only `color_swatch` and `select`. The Admin UI calls the
    // latter "نص" for a non-colour product property, so translate it here.
    type: form.type === 'color' ? 'color_swatch' : 'select',
    name_en: String(form.name_en || '').trim(),
    name_ar: String(form.name_ar || '').trim(),
  };
  // Values are managed separately from the attribute. Keep the legacy bulk
  // parser for callers that still provide values_list, but never send an
  // unrelated empty options array for the new attribute form.
  if (Object.prototype.hasOwnProperty.call(form, 'values_list')) {
    payload.options = String(form.values_list || '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean)
      .map((value) => {
        const [name, valueCode] = value.split('|', 2);
        return { name_en: name.trim(), name_ar: name.trim(), value_code: valueCode?.trim() || null };
      });
  }
  return payload;
};

// Editing an attribute renames it / changes its type; its options are managed separately (never replaced here).
export const toAttributeUpdatePayload = (form) => {
  const { options, ...rest } = toAttributePayload(form);
  return rest;
};

// An option is a colour when its value is a colour code: #rgb, #rrggbb, rgb(r, g, b), rgba(...) or a bare "r, g, b".
// The result is always a #rrggbb hex (what the storefront draws); '' when the value is not a colour.
const channel = (text) => {
  const percent = String(text).trim().endsWith('%');
  const number = Number.parseFloat(text);
  if (!Number.isFinite(number)) return null;
  const value = percent ? Math.round((number / 100) * 255) : Math.round(number);
  return value >= 0 && value <= 255 ? value : null;
};
export const parseColorCode = (value) => {
  const text = String(value ?? '').trim();
  const hex = text.match(/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i);
  if (hex) {
    const digits = hex[1].length === 3 ? [...hex[1]].map((digit) => digit + digit).join('') : hex[1].slice(0, 6);
    return `#${digits.toLowerCase()}`;
  }
  // rgb(...) / rgba(...) may use commas or spaces; a bare triplet must use commas ("102, 0, 51").
  const rgb = text.match(/^rgba?\(\s*(-?[\d.]+%?)\s*[, ]\s*(-?[\d.]+%?)\s*[, ]\s*(-?[\d.]+%?)(?:\s*[,/]\s*[\d.]+%?)?\s*\)$/i)
    || text.match(/^(-?[\d.]+%?)\s*,\s*(-?[\d.]+%?)\s*,\s*(-?[\d.]+%?)$/);
  if (!rgb) return '';
  const channels = rgb.slice(1, 4).map(channel);
  return channels.every((item) => item !== null)
    ? `#${channels.map((item) => item.toString(16).padStart(2, '0')).join('')}`
    : '';
};

export const toAttributeOptionPayload = (form) => {
  const raw = String(form.color ?? form.value_code ?? '').trim();
  return {
    name_en: String(form.name_en ?? form.label ?? '').trim(),
    name_ar: String(form.name_ar ?? form.label ?? '').trim(),
    // A colour written as rgb(...) is saved as hex; a hex code and any other value are kept as typed.
    value_code: (/^#[0-9a-f]{3,8}$/i.test(raw) ? raw : parseColorCode(raw)) || raw || null,
  };
};
