// Add-ons on a product (e.g. «تغليف كهدية»). The API keeps them per variant (`addon_ids` on the product update syncs the
// main variant, on a variant update that variant). The product form treats them as one choice for the whole product:
// what the admin ticks is written to every variant. Leaving `addon_ids` out keeps a variant's add-ons; a blank value
// (multipart cannot carry an empty array) detaches them all.

const idsOf = (list) => (Array.isArray(list) ? list : [])
  .map((item) => (item && typeof item === 'object' ? item.id : item))
  .filter((id) => id !== null && id !== undefined && id !== '')
  .map(String);

/** The add-on ids saved on the product's main variant, as strings (the form's checkbox values). */
export const productAddonIds = (product = {}) => idsOf(product.addons);

/** variant id -> its add-on ids, from the variant list or the product's `variants`. */
export const variantAddonMap = (variants = []) => Object.fromEntries((Array.isArray(variants) ? variants : [])
  .filter((variant) => variant && variant.id != null)
  .map((variant) => [String(variant.id), idsOf(variant.addons)]));

const sameSet = (a = [], b = []) => {
  const left = new Set(a.map(String));
  const right = new Set(b.map(String));
  return left.size === right.size && [...left].every((id) => right.has(id));
};

/** True when the variants do not all carry the same add-ons (saving the form makes them equal). */
export const variantsDiffer = (map = {}) => {
  const lists = Object.values(map);
  return lists.length > 1 && lists.some((list) => !sameSet(list, lists[0]));
};

/** The `addon_ids` value for a request: the ids as numbers, or '' to detach all. */
export const addonIdsValue = (ids = []) => {
  const list = idsOf(ids).map(Number).filter((id) => Number.isInteger(id) && id > 0);
  return list.length ? [...new Set(list)] : '';
};

/**
 * The variants (other than the one saved with the product) whose add-ons must change so every variant carries
 * `selected`. Variants already matching are skipped; deleted ones are left out.
 */
export const variantAddonUpdates = (selected = [], map = {}, { anchorId = null, deletedIds = [] } = {}) => {
  const skip = new Set([anchorId, ...deletedIds].filter((id) => id != null).map(String));
  return Object.entries(map)
    .filter(([id, current]) => !skip.has(id) && !sameSet(current, selected))
    .map(([id]) => id);
};

/** One add-on added to (or taken off) a variant's list, for the bulk action on the products list. */
export const withAddon = (current = [], addonId, attach = true) => {
  const ids = idsOf(current).filter((id) => id !== String(addonId));
  return attach ? [...ids, String(addonId)] : ids;
};

/** «+2.00» / «مجانية» for an add-on chip. */
export const addonPriceLabel = (addon = {}, tx = (ar) => ar) => {
  const amount = Number(addon.price_modifier ?? addon.signed_price_impact ?? 0);
  const type = addon.price_modifier_type || (amount > 0 ? 'increase' : 'none');
  if (type === 'none' || !amount) return tx('مجانية', 'Free');
  return `${type === 'decrease' ? '−' : '+'}${amount.toFixed(2)}`;
};
