// العروض (offers) and قواعد الخصم (discount rules), as the API models them:
//   - a discount rule (/v1/dashboard/discounts) is only a calculation: percentage or fixed, with an optional cap and
//     minimum order. It has no name, picture, dates or products;
//   - an offer (/v1/dashboard/offers) is what the customer sees: names, picture, dates, limits and the chosen products
//     (SKUs), linked to a discount rule, a buy-X-get-Y rule, or both (offer_type discount | bundle | combined).

import { ownEnglish } from '../../utils/englishFallback.js';
import { hasText } from '../../utils/bilingualText.js';

export const OFFER_TYPES = ['discount', 'bundle', 'combined'];

const isSet = (value) => value !== undefined && value !== null && value !== '';
const num = (value) => (isSet(value) && Number.isFinite(Number(value)) ? Number(value) : null);
const asText = (value) => (isSet(value) ? String(value) : '');
const isOn = (value) => !(value === false || value === 0 || value === '0' || value === 'false');
const first = (...values) => values.find((value) => typeof value === 'string' && value.trim()) || '';
const money = (value) => Number(value || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });

export const usesDiscount = (type) => type === 'discount' || type === 'combined';
export const usesBuyGet = (type) => type === 'bundle' || type === 'combined';

// ---- Discount rules

export const toDiscountRule = (raw = {}) => ({
  id: raw.id,
  type: raw.calculation_type === 'fixed' ? 'fixed' : 'percentage',
  value: num(raw.value) ?? 0,
  max_discount_amount: num(raw.max_discount_amount),
  min_order_amount: num(raw.min_order_amount),
  is_active: isOn(raw.is_active ?? true),
  offers_count: Number(raw.offers_count) || 0,
  discount_codes_count: Number(raw.discount_codes_count) || 0,
});

export const ruleLabel = (rule, currency = 'JOD') => {
  if (!rule) return '—';
  const type = rule.type || rule.calculation_type;
  return type === 'fixed' ? `${money(rule.value)} ${currency}` : `${money(rule.value)}%`;
};

export const emptyRuleForm = () => ({ type: 'percentage', value: '', max_discount_amount: '', min_order_amount: '', is_active: true });

export const ruleFormFrom = (rule) => ({
  type: rule.type,
  value: rule.value,
  max_discount_amount: asText(rule.max_discount_amount),
  min_order_amount: asText(rule.min_order_amount),
  is_active: rule.is_active,
});

const valueError = (type, value) => {
  const amount = num(value);
  if (amount === null || amount <= 0) return 'required';
  if (type !== 'fixed' && amount > 100) return 'too_high';
  return '';
};
const negative = (value) => isSet(value) && !(Number(value) >= 0);

export const validateRuleForm = (form = {}) => {
  const errors = {};
  const wrong = valueError(form.type, form.value);
  if (wrong) errors.value = wrong;
  if (negative(form.max_discount_amount)) errors.max_discount_amount = 'negative';
  if (negative(form.min_order_amount)) errors.min_order_amount = 'negative';
  return errors;
};

export const toRulePayload = (form) => ({
  calculation_type: form.type === 'fixed' ? 'fixed' : 'percentage',
  value: Number(form.value),
  // A cap only means something for a percentage.
  max_discount_amount: form.type === 'fixed' ? null : num(form.max_discount_amount),
  min_order_amount: num(form.min_order_amount),
  is_active: Boolean(form.is_active),
});

// ---- Offers

const day = (value) => (/^\d{4}-\d{2}-\d{2}/.test(String(value || '')) ? String(value).slice(0, 10) : '');

export const offerStatus = (raw = {}, now = Date.now()) => {
  if (!isOn(raw.is_active ?? true)) return 'paused';
  const start = day(raw.start_date) ? Date.parse(`${day(raw.start_date)}T00:00:00`) : NaN;
  const end = day(raw.end_date) ? Date.parse(`${day(raw.end_date)}T23:59:59`) : NaN;
  if (Number.isFinite(start) && now < start) return 'scheduled';
  if (Number.isFinite(end) && now > end) return 'expired';
  if (num(raw.max_uses) > 0 && Number(raw.total_uses) >= Number(raw.max_uses)) return 'expired';
  if (raw.is_valid_now === false) return 'expired';
  return 'active';
};

const productIdsOfItems = (items) => [...new Set((Array.isArray(items) ? items : [])
  .map((item) => item?.product_id ?? item?.product?.id)
  .filter(isSet)
  .map(String))];

/** An offer as the dashboard shows it. */
export const toOffer = (raw = {}) => {
  const translations = raw.translations || {};
  const discount = raw.discount?.id ? toDiscountRule({ ...raw.discount }) : null;
  const buyGet = raw.buy_get_rule?.id ? {
    id: raw.buy_get_rule.id,
    buy_quantity: Number(raw.buy_get_rule.buy_quantity) || 1,
    get_quantity: Number(raw.buy_get_rule.get_quantity) || 1,
    max_free_per_order: num(raw.buy_get_rule.max_free_per_order),
  } : null;
  const selected = productIdsOfItems(raw.items);
  const type = OFFER_TYPES.includes(raw.offer_type) ? raw.offer_type : (buyGet ? (discount ? 'combined' : 'bundle') : 'discount');
  return {
    id: raw.id,
    offer_type: type,
    name: raw.name || '',
    name_i18n: { ar: first(translations.ar?.name, raw.name_ar, raw.name), en: first(translations.en?.name, raw.name_en, raw.name) },
    description_i18n: { ar: first(translations.ar?.description, raw.description_ar), en: first(translations.en?.description, raw.description_en) },
    discount,
    buy_get_rule: buyGet,
    discount_id: raw.discount_id ?? discount?.id ?? null,
    buy_get_rule_id: raw.buy_get_rule_id ?? buyGet?.id ?? null,
    image: raw.image || raw.image_url || '',
    start_date: raw.start_date || null,
    end_date: raw.end_date || null,
    total_uses: Number(raw.total_uses) || 0,
    max_uses: num(raw.max_uses),
    max_per_customer: num(raw.max_per_customer),
    sort_order: num(raw.sort_order) ?? undefined,
    is_active: isOn(raw.is_active ?? true),
    status: offerStatus(raw),
    selected_products: selected,
    products_count: Number(raw.items_count ?? selected.length) || 0,
  };
};

/** "20%", "5 JOD", "Buy 2 get 1" or both. */
export const offerDealLabel = (offer, { currency = 'JOD', lang = 'ar' } = {}) => {
  const parts = [];
  if (usesDiscount(offer.offer_type) && offer.discount) parts.push(ruleLabel(offer.discount, currency));
  if (usesBuyGet(offer.offer_type) && offer.buy_get_rule) {
    const { buy_quantity: buy, get_quantity: get } = offer.buy_get_rule;
    parts.push(lang === 'en' ? `Buy ${buy} get ${get}` : `اشترِ ${buy} واحصل على ${get}`);
  }
  return parts.join(' + ') || '—';
};

export const emptyOfferForm = () => ({
  name_ar: '', name_en: '', description_ar: '', description_en: '',
  offer_type: 'discount',
  rule_source: 'new', discount_id: '',
  type: 'percentage', value: '', max_discount_amount: '', min_order_amount: '',
  buy_quantity: '', get_quantity: '', max_free_per_order: '',
  applies_to: 'all', selected_products: [],
  start_date: '', end_date: '', max_uses: '', max_per_customer: '',
  is_active: true,
});

/** The edit form of a saved offer. `allProductIds` tells whether it covers the whole catalog. */
export const offerFormFrom = (offer, allProductIds = []) => {
  const selected = [...(offer.selected_products || [])];
  const everything = allProductIds.length > 0 && allProductIds.every((id) => selected.includes(String(id)));
  return {
    ...emptyOfferForm(),
    name_ar: offer.name_i18n?.ar || '',
    name_en: ownEnglish(offer.name_i18n?.en, offer.name_i18n?.ar),
    description_ar: offer.description_i18n?.ar || '',
    description_en: offer.description_i18n?.en || '',
    offer_type: offer.offer_type,
    discount_id: asText(offer.discount_id),
    type: offer.discount?.type || 'percentage',
    value: offer.discount ? offer.discount.value : '',
    max_discount_amount: asText(offer.discount?.max_discount_amount),
    min_order_amount: asText(offer.discount?.min_order_amount),
    buy_quantity: asText(offer.buy_get_rule?.buy_quantity),
    get_quantity: asText(offer.buy_get_rule?.get_quantity),
    max_free_per_order: asText(offer.buy_get_rule?.max_free_per_order),
    applies_to: everything ? 'all' : 'products',
    selected_products: selected,
    start_date: day(offer.start_date),
    end_date: day(offer.end_date),
    max_uses: asText(offer.max_uses),
    max_per_customer: asText(offer.max_per_customer),
    is_active: offer.is_active,
  };
};

const wholeFromOne = (value) => Number.isInteger(Number(value)) && Number(value) >= 1;

/** What is wrong with the form, by field. An empty object means it can be saved. */
export const validateOfferForm = (form = {}) => {
  const errors = {};
  if (!hasText(form.name_ar)) errors.name_ar = 'required';
  if (usesDiscount(form.offer_type)) {
    if (form.rule_source === 'saved') {
      if (!isSet(form.discount_id)) errors.discount_id = 'required';
    } else {
      const wrong = valueError(form.type, form.value);
      if (wrong) errors.value = wrong;
      if (negative(form.max_discount_amount)) errors.max_discount_amount = 'negative';
      if (negative(form.min_order_amount)) errors.min_order_amount = 'negative';
    }
  }
  if (usesBuyGet(form.offer_type)) {
    if (!wholeFromOne(form.buy_quantity)) errors.buy_quantity = 'required';
    if (!wholeFromOne(form.get_quantity)) errors.get_quantity = 'required';
    if (isSet(form.max_free_per_order) && !wholeFromOne(form.max_free_per_order)) errors.max_free_per_order = 'invalid';
  }
  if (isSet(form.max_uses) && !wholeFromOne(form.max_uses)) errors.max_uses = 'invalid';
  if (isSet(form.max_per_customer) && !wholeFromOne(form.max_per_customer)) errors.max_per_customer = 'invalid';
  if (form.applies_to === 'products' && !(form.selected_products || []).length) errors.selected_products = 'required';
  if (form.start_date && form.end_date && form.end_date < form.start_date) errors.end_date = 'before_start';
  return errors;
};

const sameRule = (form, rule) => Boolean(rule)
  && form.type === rule.type
  && Number(form.value) === rule.value
  && (form.type === 'fixed' || num(form.max_discount_amount) === rule.max_discount_amount)
  && num(form.min_order_amount) === rule.min_order_amount;

const sameBuyGet = (form, rule) => Boolean(rule)
  && Number(form.buy_quantity) === rule.buy_quantity
  && Number(form.get_quantity) === rule.get_quantity
  && num(form.max_free_per_order) === rule.max_free_per_order;

/**
 * The fields of a create / update request. A null means "empty this field" (sent blank on an update, left out on a
 * create). A rule that did not change is referenced by its id, so saving an offer does not make a new rule each time.
 * "All products" sends every product of the catalog (`allProductIds`) as it is now.
 */
export const toOfferPayload = (form, { allProductIds = [], original = null } = {}) => {
  const ids = form.applies_to === 'products' ? form.selected_products || [] : allProductIds;
  const payload = {
    name_en: String(form.name_en || '').trim(),
    name_ar: String(form.name_ar || '').trim(),
    description_en: String(form.description_en || '').trim() || null,
    description_ar: String(form.description_ar || '').trim() || null,
    offer_type: form.offer_type,
    start_date: form.start_date ? `${form.start_date} 00:00:00` : null,
    end_date: form.end_date ? `${form.end_date} 23:59:59` : null,
    max_uses: num(form.max_uses),
    max_per_customer: num(form.max_per_customer),
    is_active: Boolean(form.is_active),
    product_ids: [...new Set(ids.map(Number))],
  };

  if (!usesDiscount(form.offer_type)) payload.discount_id = null;
  else if (form.rule_source === 'saved') payload.discount_id = Number(form.discount_id);
  else if (sameRule(form, original?.discount)) payload.discount_id = original.discount.id;
  else {
    const rule = toRulePayload(form);
    payload.calculation_type = rule.calculation_type;
    payload.value = rule.value;
    if (rule.max_discount_amount !== null) payload.max_discount_amount = rule.max_discount_amount;
    if (rule.min_order_amount !== null) payload.min_order_amount = rule.min_order_amount;
  }

  if (!usesBuyGet(form.offer_type)) payload.buy_get_rule_id = null;
  else if (sameBuyGet(form, original?.buy_get_rule)) payload.buy_get_rule_id = original.buy_get_rule.id;
  else {
    payload.buy_quantity = Number(form.buy_quantity);
    payload.get_quantity = Number(form.get_quantity);
    if (isSet(form.max_free_per_order)) payload.max_free_per_order = Number(form.max_free_per_order);
  }
  return payload;
};

/** Every purchasable id of the catalog: each product and its variants. */
export const catalogProductIds = (products = []) => [...new Set(products.flatMap((product) => [
  product.id,
  ...(Array.isArray(product.variants) ? product.variants.map((variant) => variant.id) : []),
]).filter(isSet).map(String))];
