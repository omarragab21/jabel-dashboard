// العلامات التجارية (brands), as /v1/dashboard/brands models them:
//   list     GET    ?search, is_active, is_featured, per_page (paginated)
//   create   POST   multipart: name_ar, name_en (required), slug_ar/en, description_ar/en, logo_file | logo_url,
//                   is_active, is_featured, sort_order, product_ids[]
//   update   POST   the same fields + _method=PUT, remove_logo
//   toggle   PATCH  /{id}/toggle-status       delete  DELETE /{id}
// A product is linked to a brand by its own `brand_id` (null detaches it), or from the brand through `product_ids`.

import { hasText } from '../../utils/bilingualText.js';
import { ownEnglish } from '../../utils/englishFallback.js';

export const BRAND_LOGO_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'];
export const BRAND_LOGO_MAX_BYTES = 5 * 1024 * 1024;

const isSet = (value) => value !== undefined && value !== null && value !== '';
const text = (value) => (typeof value === 'string' ? value.trim() : '');
const firstText = (...values) => values.map(text).find(Boolean) || '';
const isOn = (value) => !(value === false || value === 0 || value === '0' || value === 'false' || value === null || value === undefined);
const idList = (list) => [...new Set((Array.isArray(list) ? list : []).map((item) => (item && typeof item === 'object' ? item.id : item)).filter(isSet).map(Number).filter(Number.isFinite))];

const logoOf = (raw) => {
  const candidate = raw.logo_url ?? raw.logo ?? raw.image_url ?? raw.image;
  if (!candidate) return '';
  return typeof candidate === 'string' ? candidate : (candidate.url || candidate.image_url || candidate.path || '');
};

/** A brand from the API, with both language names (the old `name` JSON shape is still understood). */
export const toBrand = (raw = {}) => {
  const translations = raw.translations || {};
  const nameObject = raw.name && typeof raw.name === 'object' ? raw.name : {};
  const plainName = typeof raw.name === 'string' ? raw.name : '';
  const nameAr = firstText(translations.ar?.name, raw.name_i18n?.ar, raw.name_ar, nameObject.ar, plainName);
  const nameEn = firstText(translations.en?.name, raw.name_i18n?.en, raw.name_en, nameObject.en, plainName);
  const plainDescription = typeof raw.description === 'string' ? raw.description : '';
  const productIds = raw.product_ids !== undefined ? idList(raw.product_ids) : idList(raw.products);
  return {
    ...raw,
    id: raw.id,
    name: firstText(plainName, nameAr, nameEn),
    name_i18n: { ar: nameAr, en: nameEn },
    slug_i18n: { ar: firstText(translations.ar?.slug, raw.slug_ar, raw.slug), en: firstText(translations.en?.slug, raw.slug_en, raw.slug) },
    description_i18n: {
      ar: firstText(translations.ar?.description, raw.description_ar, plainDescription),
      en: firstText(translations.en?.description, raw.description_en, plainDescription),
    },
    logo: logoOf(raw),
    is_active: isOn(raw.is_active ?? true),
    is_featured: isOn(raw.is_featured ?? false),
    sort_order: Number(raw.sort_order) || 0,
    product_ids: productIds,
    products_count: Number(raw.products_count ?? raw.products_count_total ?? productIds.length) || 0,
  };
};

export const brandLabel = (brand, lang = 'ar') => {
  const i18n = brand?.name_i18n || {};
  return (lang === 'en' ? firstText(i18n.en, i18n.ar) : firstText(i18n.ar, i18n.en)) || firstText(brand?.name) || (brand?.id ? `#${brand.id}` : '');
};

// ---- The form

export const emptyBrandForm = () => ({
  name_ar: '', name_en: '', slug_ar: '', slug_en: '', description_ar: '', description_en: '',
  logo: null, remove_logo: false, is_active: true, is_featured: false, sort_order: 0, product_ids: [],
});

export const brandFormFrom = (brand) => ({
  name_ar: brand.name_i18n?.ar || '',
  name_en: ownEnglish(brand.name_i18n?.en, brand.name_i18n?.ar),
  slug_ar: brand.slug_i18n?.ar || '', slug_en: brand.slug_i18n?.en || '',
  description_ar: brand.description_i18n?.ar || '',
  description_en: ownEnglish(brand.description_i18n?.en, brand.description_i18n?.ar),
  logo: null, remove_logo: false,
  is_active: brand.is_active !== false, is_featured: Boolean(brand.is_featured),
  sort_order: brand.sort_order || 0,
  product_ids: idList(brand.product_ids),
});

/** Field -> reason. An empty object means the form can be sent. */
export const validateBrandForm = (form = {}) => {
  const errors = {};
  if (!hasText(form.name_ar)) errors.name_ar = 'required';
  else if (String(form.name_ar).trim().length > 255) errors.name_ar = 'too_long';
  if (String(form.name_en || '').trim().length > 255) errors.name_en = 'too_long';
  if (String(form.description_ar || '').length > 2000) errors.description_ar = 'too_long';
  if (String(form.description_en || '').length > 2000) errors.description_en = 'too_long';
  if (String(form.slug_ar || '').length > 255) errors.slug_ar = 'too_long';
  if (String(form.slug_en || '').length > 255) errors.slug_en = 'too_long';
  if (isSet(form.sort_order) && !(Number.isInteger(Number(form.sort_order)) && Number(form.sort_order) >= 0)) errors.sort_order = 'invalid';
  const logo = form.logo;
  if (logo && typeof logo === 'object') {
    if (logo.type && !BRAND_LOGO_TYPES.includes(logo.type)) errors.logo = 'type';
    else if (Number(logo.size) > BRAND_LOGO_MAX_BYTES) errors.logo = 'size';
  }
  return errors;
};

const sameIds = (a, b) => {
  const left = idList(a).sort((x, y) => x - y);
  const right = idList(b).sort((x, y) => x - y);
  return left.length === right.length && left.every((id, index) => id === right[index]);
};

/**
 * The fields of the create / update request (the logo file travels separately).
 *  - the English name falls back to the Arabic one when left empty (the API requires both);
 *  - a blank slug is left out, so the server builds one; a blank description is sent as null on an update (clears it);
 *  - product_ids is sent when it differs from `originalProductIds` (always on create when not empty), and
 *    an emptied list goes as null so the products are detached.
 */
export const toBrandPayload = (form = {}, { isEdit = false, originalProductIds = [] } = {}) => {
  const nameAr = String(form.name_ar || '').trim();
  const payload = {
    name_ar: nameAr,
    name_en: String(form.name_en || '').trim() || nameAr,
    is_active: Boolean(form.is_active),
    is_featured: Boolean(form.is_featured),
    sort_order: Number(form.sort_order) || 0,
  };
  ['slug_ar', 'slug_en'].forEach((key) => {
    const value = String(form[key] || '').trim();
    if (value) payload[key] = value;
  });
  ['description_ar', 'description_en'].forEach((key) => {
    const value = String(form[key] || '').trim();
    if (value) payload[key] = value;
    else if (isEdit) payload[key] = null;
  });
  const ids = idList(form.product_ids);
  if (isEdit ? !sameIds(ids, originalProductIds) : ids.length) payload.product_ids = ids.length ? ids : null;
  if (isEdit && form.remove_logo && !form.logo) payload.remove_logo = true;
  return payload;
};

// ---- The list

/** The list as shown: filtered by name (either language), status and "featured", in the dashboard's order. */
export const filterBrands = (brands = [], { search = '', status = '', featured = '' } = {}) => {
  const query = String(search || '').trim().toLowerCase();
  return brands
    .filter((brand) => {
      if (query) {
        const haystack = [brand.name_i18n?.ar, brand.name_i18n?.en, brand.name, brand.slug_i18n?.ar, brand.slug_i18n?.en].filter(Boolean).join(' ').toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      if (status === '1' && !brand.is_active) return false;
      if (status === '0' && brand.is_active) return false;
      if (featured === '1' && !brand.is_featured) return false;
      if (featured === '0' && brand.is_featured) return false;
      return true;
    })
    .sort((a, b) => (a.sort_order - b.sort_order) || (Number(a.id) - Number(b.id)));
};

export const brandStats = (brands = []) => ({
  total: brands.length,
  active: brands.filter((brand) => brand.is_active).length,
  featured: brands.filter((brand) => brand.is_featured).length,
});

// ---- Products and brands

/** The brand id a product is linked to (from `brand_id` or its `brand` object), as text; '' when it has none. */
export const productBrandId = (product) => {
  const value = product?.brand_id ?? (product?.brand && typeof product.brand === 'object' ? product.brand.id : product?.brand);
  return isSet(value) ? String(value) : '';
};

/** The product list narrowed to one brand ('' keeps all, 'none' keeps the products with no brand). */
export const filterProductsByBrand = (products = [], brandId = '') => {
  if (!isSet(brandId)) return products;
  if (brandId === 'none') return products.filter((product) => !productBrandId(product));
  return products.filter((product) => productBrandId(product) === String(brandId));
};

/** brand_id for the product request: a number, or null to detach the brand. */
export const brandIdForPayload = (value) => (isSet(value) && Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : null);
