// The dashboard's product API sends the texts in one language only (the request's Accept-Language), with no
// `translations`. The editor needs both, or saving writes one language over the other.
const FIELDS = ['name', 'product_description', 'key_features', 'tips', 'shipping_info'];

export const hasBothLanguages = (product) => Boolean(product?.translations?.ar?.name && product?.translations?.en?.name);

/** `translations` built from the same product read once in Arabic and once in English. */
export const translationsFromReads = (arabic = {}, english = {}) => {
  const pick = (record) => Object.fromEntries(FIELDS.map((field) => [field, record?.[field] ?? '']));
  return { ar: pick(arabic), en: pick(english) };
};
