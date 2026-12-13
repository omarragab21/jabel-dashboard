// The pages the app shows differently from the website (Mobile settings > Homepage, Product details, Visual
// identity). Each is the website form saving to `mobile_<key>`; until saved, the website's value stands.
// Everything else is shared and edited once under General settings.
const PREFIX = 'mobile_';
const both = (...names) => names.flatMap((name) => [`${name}_ar`, `${name}_en`]);

export const MOBILE_SITE_KEYS = Object.freeze({
  homepage: ['home_product_sections', ...both('home_section_category_title', 'home_section_offers_title')],
  producttabs: ['product_tabs'],
  branding: ['logo', 'primary_color'],
});

const OWN_KEYS = new Set(Object.values(MOBILE_SITE_KEYS).flat());
const hasValue = (value) => value !== undefined && value !== null && value !== '';

/** The settings rows the mobile pages show: the website rows, with every mobile value laid over its key. */
export const mergeMobileRows = (rows = []) => {
  const list = Array.isArray(rows) ? rows : [];
  const merged = new Map(list.filter((row) => !row.key.startsWith(PREFIX)).map((row) => [row.key, row]));
  for (const row of list) {
    if (!row.key.startsWith(PREFIX) || !hasValue(row.value)) continue;
    const key = row.key.slice(PREFIX.length);
    if (OWN_KEYS.has(key)) merged.set(key, { ...(merged.get(key) || {}), key, value: row.value });
  }
  return [...merged.values()];
};

/** The bulk payload of one mobile page: only its own keys, so the website settings are never touched. */
export const mobileSiteEntries = (section, values) => (MOBILE_SITE_KEYS[section] || []).map((key) => ({
  key: `${PREFIX}${key}`,
  group: 'general',
  value: hasValue(values[key]) && values[key] !== '[]' ? values[key] : null,
  is_active: true,
}));
