// A customer's favourites, from GET /v1/dashboard/users/{id}/wishlist: [{ id, product_id, created_at, product }].
// An entry without a product is dropped; the newest comes first (then the higher id, so the order is stable).
const money = (value) => Math.round((Number(value) || 0) * 100) / 100;
const day = (value) => (value ? String(value).slice(0, 10) : '');
const list = (value) => (Array.isArray(value) ? value : []);
const newestFirst = (a, b) => String(b.createdAt).localeCompare(String(a.createdAt)) || Number(b.id) - Number(a.id);

export const toWishlistItems = (raw = []) => list(raw)
  .filter((entry) => entry && (entry.product || entry.product_id || entry.name))
  .map((entry) => {
    const product = entry.product || entry;
    const image = product.images?.find((i) => i.is_primary)?.image_url || product.images?.[0]?.image_url || product.image_url || '';
    return {
      id: entry.id ?? product.id,
      productId: product.id ?? entry.product_id ?? null,
      productName: product.name || '',
      price: money(product.final_price ?? product.price),
      originalPrice: money(product.price),
      hasDiscount: Boolean(product.has_discount),
      categoryName: product.category?.name || '',
      available: product.is_active !== false,
      image,
      date: day(entry.created_at),
      createdAt: entry.created_at || '',
    };
  })
  .sort(newestFirst);
