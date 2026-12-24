import { translationsFromReads } from '../domain/catalog/productLanguages.js';
import tijaraAdminApi from '../infrastructure/api/tijaraAdminApi';
import { readAllPages } from '../utils/pagination';
import { toFinancialReport } from '../domain/reports/financialReport';
import {
  dataFromResponse,
  listFromResponse,
  toAttribute,
  toCategory,
  toDiscountCode,
  toProduct,
} from '../domain/catalog/adminCatalog';
import { toOffer } from '../domain/offers/offers';
import { toBrand } from '../domain/brands/brands';
import { toAddon } from '../domain/addons/addons';
import { couponAnnouncement } from '../domain/notifications/couponNotice';

// Tells everyone (site + dashboard) through Firestore. Loaded on demand and never allowed to break the save.
const announce = async (details) => {
  try {
    const { publishNotification } = await import('../firebase/notificationsStore');
    await publishNotification(details);
  } catch { /* the save already succeeded */ }
};

const MAX_PAGES = 50;

// Laravel paginates these collections (categories: 10/page). Walk every page
// so nothing is hidden from the admin. The admin lists explicitly request all
// statuses; the UI applies the selected status filter after normalization.
const mapList = async (request, mapper, params = {}) => (await readAllPages(request, params, { maxPages: MAX_PAGES })).map(mapper);
const mapData = (request, mapper) => request().then((response) => mapper(dataFromResponse(response.data)));

export const adminCatalogService = {
  listCategories: (params = {}) => mapList(tijaraAdminApi.listCategories, toCategory, params),
  createCategory: (payload, image) => mapData(() => tijaraAdminApi.createCategory(payload, image), toCategory),
  updateCategory: (id, payload, image) => mapData(() => tijaraAdminApi.updateCategory(id, payload, image), toCategory),
  getCategory: (id) => mapData(() => tijaraAdminApi.getCategory(id), toCategory),
  deleteCategory: tijaraAdminApi.deleteCategory,
  bulkCategoryAction: tijaraAdminApi.bulkCategoryAction,

  listProducts: (params) => tijaraAdminApi.listProducts(params).then((response) => ({
    ...response.data,
    data: listFromResponse(response.data).map(toProduct),
    items: listFromResponse(response.data).map(toProduct),
  })),
  // The categories endpoint does not include products_count. Collect every
  // product page so CategoriesView can calculate authoritative counters.
  listAllProducts: async (params = {}) => (await readAllPages(tijaraAdminApi.listProducts, params, { maxPages: MAX_PAGES })).map(toProduct),
  createProduct: async (payload, files) => {
    const product = await mapData(() => tijaraAdminApi.createProduct(payload, files), toProduct);
    if (product?.id && product.is_active !== false) {
      announce({
        type: 'product',
        title: { ar: 'منتج جديد', en: 'New product' },
        body: { ar: product.name_i18n?.ar || product.name, en: product.name_i18n?.en || product.name },
        link: `/product/${encodeURIComponent(product.id)}`,
        adminLink: '/admin/products',
      });
    }
    return product;
  },
  updateProduct: (id, payload, files) => mapData(() => tijaraAdminApi.updateProduct(id, payload, files), toProduct),
  getProduct: (id) => mapData(() => tijaraAdminApi.getProduct(id), toProduct),
  // The product with its Arabic and English texts, for the editor.
  getProductInBothLanguages: async (id) => {
    const [arabic, english] = (await Promise.all(['ar', 'en'].map((lang) => tijaraAdminApi.getProduct(id, lang))))
      .map((response) => dataFromResponse(response.data));
    return toProduct({ ...arabic, translations: arabic?.translations?.en?.name ? arabic.translations : translationsFromReads(arabic, english) });
  },
  deleteProduct: tijaraAdminApi.deleteProduct,
  bulkProductAction: tijaraAdminApi.bulkProductAction,

  // Variants of one product: [{ id, price, final_price, number (stock), is_main, is_active, attributes, images }]
  listVariants: (productId) => tijaraAdminApi.listVariants(productId).then((response) => listFromResponse(response.data)),
  createVariant: (productId, payload, files) => mapData(() => tijaraAdminApi.createVariant(productId, payload, files), (value) => value),
  updateVariant: (productId, variantId, payload, files) => mapData(() => tijaraAdminApi.updateVariant(productId, variantId, payload, files), (value) => value),
  deleteVariant: tijaraAdminApi.deleteVariant,

  // QA 2026-12-12 (item 3): products carry no sales figure, so the products screen's «إجمالي المبيعات» card summed
  // nothing and showed 0. It now reads the same number as التقارير المالية: gross_sales, over all time.
  totalSales: ({ start, end }) => tijaraAdminApi.getFinancialReport({ start_date: start, end_date: end })
    .then((response) => toFinancialReport(response.data?.data ?? response.data).summary.gross),
  listAttributes: () => mapList(tijaraAdminApi.listAttributes, toAttribute),
  createAttribute: (payload) => mapData(() => tijaraAdminApi.createAttribute(payload), toAttribute),
  updateAttribute: (id, payload) => mapData(() => tijaraAdminApi.updateAttribute(id, payload), toAttribute),
  getAttribute: (id) => mapData(() => tijaraAdminApi.getAttribute(id), toAttribute),
  deleteAttribute: tijaraAdminApi.deleteAttribute,
  createAttributeOption: (attributeId, payload) => mapData(() => tijaraAdminApi.createAttributeOption(attributeId, payload), toAttribute),
  updateAttributeOption: (attributeId, optionId, payload) => mapData(() => tijaraAdminApi.updateAttributeOption(attributeId, optionId, payload), toAttribute),
  deleteAttributeOption: tijaraAdminApi.deleteAttributeOption,

  listDiscountCodes: (params = {}) => mapList(tijaraAdminApi.listDiscountCodes, toDiscountCode, params),
  createDiscountCode: async (payload, image) => {
    const code = await mapData(() => tijaraAdminApi.createDiscountCode(payload, image), toDiscountCode);
    // A new, active code is announced to the customers (site bell + toast) with a copy-the-code dialog.
    const notice = payload?.is_active ? couponAnnouncement(payload) : null;
    if (notice) announce(notice);
    return code;
  },
  updateDiscountCode: (id, payload, image) => mapData(() => tijaraAdminApi.updateDiscountCode(id, payload, image), toDiscountCode),
  getDiscountCode: (id) => mapData(() => tijaraAdminApi.getDiscountCode(id), toDiscountCode),
  deleteDiscountCode: tijaraAdminApi.deleteDiscountCode,

  // العروض
  // Brands: every page of the (paginated) list, and the single-brand calls.
  listBrands: (params = {}) => mapList(tijaraAdminApi.listBrands, toBrand, { per_page: 100, ...params }),
  getBrand: (id) => mapData(() => tijaraAdminApi.getBrand(id), toBrand),
  createBrand: (payload, logo = null) => mapData(() => tijaraAdminApi.createBrand(payload, logo), toBrand),
  updateBrand: (id, payload, logo = null) => mapData(() => tijaraAdminApi.updateBrand(id, payload, logo), toBrand),
  toggleBrandStatus: (id) => tijaraAdminApi.toggleBrandStatus(id),
  // Add-ons: every page of the list, and the single add-on calls.
  listAddons: (params = {}) => mapList(tijaraAdminApi.listAddons, toAddon, { per_page: 100, ...params }),
  getAddon: (id) => mapData(() => tijaraAdminApi.getAddon(id), toAddon),
  createAddon: (payload, image = null) => mapData(() => tijaraAdminApi.createAddon(payload, image), toAddon),
  updateAddon: (id, payload, image = null) => mapData(() => tijaraAdminApi.updateAddon(id, payload, image), toAddon),
  toggleAddonStatus: (id) => tijaraAdminApi.toggleAddonStatus(id),
  deleteAddon: (id) => tijaraAdminApi.deleteAddon(id),
  deleteBrand: (id) => tijaraAdminApi.deleteBrand(id),
  listOffers: (params = {}) => mapList(tijaraAdminApi.listOffers, toOffer, params),
  // The list may not carry the offer's products, so the edit form reads the offer itself.
  getOffer: (id) => mapData(() => tijaraAdminApi.getOffer(id), toOffer),
  createOffer: async (payload, image = null) => {
    const offer = await mapData(() => tijaraAdminApi.createOffer(payload, image), toOffer);
    // A new, active offer is announced to the customers (site bell + toast).
    if (offer?.id && payload.is_active !== false) {
      announce({
        type: 'offer',
        title: { ar: 'عرض جديد', en: 'New offer' },
        body: { ar: offer.name_i18n.ar || payload.name_ar, en: offer.name_i18n.en || payload.name_en },
        link: `/offers?offer=${encodeURIComponent(offer.id)}`,
        adminLink: '/admin/offers',
      });
    }
    return offer;
  },
  updateOffer: (id, payload, image = null) => tijaraAdminApi.updateOffer(id, payload, image),
  toggleOffer: (id) => tijaraAdminApi.toggleOfferStatus(id),
  deleteOffer: (id) => tijaraAdminApi.deleteOffer(id),
  attachOfferProducts: (id, productIds) => tijaraAdminApi.attachOfferProducts(id, [...new Set(productIds.map(Number))]),
  detachOfferProducts: (id, productIds) => tijaraAdminApi.detachOfferProducts(id, [...new Set(productIds.map(Number))]),

};

export default adminCatalogService;
