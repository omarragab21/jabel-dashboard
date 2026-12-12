// إدارة الصلاحيات: which dashboard modules an administrator can open.
//
// The API (Postman "Permissions" + "Users" folders) models permissions as flat keys, one per module, all of them
// "view" keys: GET /v1/dashboard/permissions/registry lists the 19 keys and a user stores them as
// `permissions: ['orders.view', 'products.view']` (multipart: permissions[0]=orders.view ...).
// There is one key per module and no separate create / update / delete keys: on the server a key gives full control
// of its module (list, add, edit, delete). So the editor offers one action per module, `read`, shown as "full control".
// A super admin has everything.
//
// Inside the editor a permission set stays { [moduleKey]: ['read'] } (the module key is the part of the API key before
// ".view"); `toPermissionsPayload` turns it into the API's key list and `normalizePermissions` reads the API's list back.
// The API lists `users.view` as an alias of `customers.view`; the editor offers only the customers module.

export const PERMISSION_ACTIONS = ['read'];

export const ACTION_LABELS = {
  read: ['تحكم كامل (عرض وإضافة وتعديل وحذف)', 'Full control (view, add, edit, delete)'],
};

const READ_ONLY = ['read'];

// Same order and grouping as the sidebar. `route` is where the module lives; `apiKey` is the key the API stores.
export const PERMISSION_GROUPS = [
  {
    key: 'overview',
    label: ['نظرة عامة', 'Overview'],
    modules: [
      { key: 'overview', route: '/admin/dashboard', label: ['لوحة القيادة والإحصائيات', 'Dashboard & statistics'], actions: READ_ONLY },
    ],
  },
  {
    key: 'catalog',
    label: ['الكتالوج والمخزون', 'Catalog & inventory'],
    modules: [
      { key: 'categories', route: '/admin/categories', label: ['أقسام المنتجات', 'Product categories'], actions: READ_ONLY },
      { key: 'brands', route: '/admin/brands', label: ['العلامات التجارية', 'Brands'], actions: READ_ONLY },
      { key: 'products', route: '/admin/products', label: ['المنتجات (والمخزون مع التقارير)', 'Products (and stock with reports)'], actions: READ_ONLY },
      { key: 'attributes', route: '/admin/attributes', label: ['خصائص المنتجات', 'Product attributes'], actions: READ_ONLY },
    ],
  },
  {
    key: 'sales',
    label: ['المبيعات والعملاء', 'Sales & customers'],
    modules: [
      { key: 'orders', route: '/admin/orders', label: ['الطلبات', 'Orders'], actions: READ_ONLY },
      { key: 'returns', route: '/admin/returns', label: ['المرتجعات', 'Returns'], actions: READ_ONLY },
      { key: 'reviews', route: '/admin/reviews', label: ['تقييمات المنتجات', 'Product reviews'], actions: READ_ONLY },
      { key: 'customers', route: '/admin/customers', label: ['العملاء والمستخدمون', 'Customers & users'], actions: READ_ONLY },
      { key: 'contacts', route: '/admin/messages', label: ['رسائل العملاء', 'Customer messages'], actions: READ_ONLY },
    ],
  },
  {
    key: 'marketing',
    label: ['التسويق', 'Marketing'],
    modules: [
      { key: 'discount_codes', route: '/admin/discounts', label: ['أكواد الخصم', 'Discount codes'], actions: READ_ONLY },
      { key: 'offers', route: '/admin/offers', label: ['إدارة العروض', 'Offers'], actions: READ_ONLY },
      { key: 'discounts', route: '/admin/discount-rules', label: ['قواعد الخصم', 'Discount rules'], actions: READ_ONLY },
      { key: 'sliders', route: '/admin/sliders', label: ['البانرات الرئيسية', 'Homepage Banners'], actions: READ_ONLY },
      { key: 'blog', route: '/admin/blog', label: ['المدونة وتصنيفاتها', 'Blog and categories'], actions: READ_ONLY },
    ],
  },
  {
    key: 'locations',
    label: ['المواقع والفروع', 'Locations & branches'],
    modules: [
      { key: 'locations', route: '/admin/cities', label: ['المدن والمناطق والفروع', 'Cities, areas & branches'], actions: READ_ONLY },
    ],
  },
  {
    key: 'finance',
    label: ['المالية', 'Finance'],
    modules: [
      { key: 'reports', route: '/admin/financial-reports', label: ['التقارير المالية وحركات المخزون', 'Financial & stock reports'], actions: READ_ONLY },
    ],
  },
  {
    key: 'settings',
    label: ['إعداد الموقع', 'Site setup'],
    modules: [
      { key: 'settings', route: '/admin/settings/general', label: ['إعدادات الموقع', 'Site settings'], actions: READ_ONLY },
      { key: 'site_images', route: '/admin/settings/site-images', label: ['صور الموقع', 'Site images'], actions: READ_ONLY },
      { key: 'new_paper_lines', route: '/admin/settings/newsbar', label: ['شريط الأخبار', 'News bar'], actions: READ_ONLY },
    ],
  },
];

export const PERMISSION_MODULES = PERMISSION_GROUPS.flatMap((group) => group.modules.map((module) => ({ ...module, apiKey: `${module.key}.view`, group: group.key })));
const MODULE_BY_KEY = Object.fromEntries(PERMISSION_MODULES.map((module) => [module.key, module]));

export const moduleLabel = (key, lang = 'ar') => {
  const pair = MODULE_BY_KEY[key]?.label;
  return pair ? pair[lang === 'ar' ? 0 : 1] : String(key);
};

/** Every module with every action it offers. */
export const allPermissions = () => Object.fromEntries(PERMISSION_MODULES.map((module) => [module.key, [...module.actions]]));

// ---- Roles --------------------------------------------------------------------------------------------------------
// Each role starts from a preset that the admin can still adjust. `custom` starts empty. `super_admin` always has
// everything (it is also the only role the API accepts today).

const preset = (spec) => Object.fromEntries(Object.entries(spec).map(([key, actions]) => [key, actions === 'all' ? [...MODULE_BY_KEY[key].actions] : actions]));

export const ROLE_PRESETS = {
  super_admin: allPermissions(),
  // A key is full control of its module, so a new `admin` starts with nothing: the super admin picks each module.
  admin: {},
  sales_manager: preset({
    overview: 'all', orders: 'all', returns: 'all', customers: 'all', reviews: 'all', contacts: 'all', products: 'all',
    discount_codes: 'all', discounts: 'all', reports: 'all',
  }),
  catalog_manager: preset({
    overview: 'all', categories: 'all', brands: 'all', products: 'all', attributes: 'all', reviews: 'all',
  }),
  inventory_manager: preset({
    overview: 'all', products: 'all', orders: 'all', returns: 'all', locations: 'all',
  }),
  marketing_manager: preset({
    overview: 'all', discount_codes: 'all', discounts: 'all', offers: 'all', sliders: 'all', customers: 'all', products: 'all',
    blog: 'all', settings: 'all', site_images: 'all', new_paper_lines: 'all',
  }),
  customer_support: preset({
    overview: 'all', orders: 'all', returns: 'all', customers: 'all', reviews: 'all', contacts: 'all',
  }),
  accountant: preset({
    overview: 'all', reports: 'all', orders: 'all', returns: 'all', customers: 'all',
  }),
  custom: {},
};

export const ROLE_KEYS = Object.keys(ROLE_PRESETS);

export const ROLE_LABELS = {
  super_admin: ['أدمن', 'Super admin'],
  admin: ['مدير', 'Admin'],
  sales_manager: ['مدير مبيعات', 'Sales manager'],
  catalog_manager: ['مدير المنتجات', 'Catalog manager'],
  inventory_manager: ['مدير المخزون', 'Inventory manager'],
  marketing_manager: ['مدير تسويق', 'Marketing manager'],
  customer_support: ['خدمة العملاء', 'Customer support'],
  accountant: ['محاسب', 'Accountant'],
  custom: ['مخصص', 'Custom'],
};

export const ROLE_DESCRIPTIONS = {
  super_admin: ['صلاحيات كاملة على كل الأقسام', 'Full access to every module'],
  admin: ['تحكم كامل في الأقسام المحددة فقط (عرض وإضافة وتعديل وحذف)', 'Full control of the chosen modules only (view, add, edit, delete)'],
  sales_manager: ['الطلبات والمرتجعات والعملاء مع الاطلاع على المنتجات والتقارير', 'Orders, returns and customers, with view access to products and reports'],
  catalog_manager: ['الأقسام والمنتجات والخصائص والمخزون', 'Categories, products, attributes and stock'],
  inventory_manager: ['المخزون مع الاطلاع على المنتجات والطلبات', 'Stock, with view access to products and orders'],
  marketing_manager: ['الخصومات والعروض والبانرات وصفحات الموقع التسويقية', 'Discounts, offers, banners and the marketing pages of the site'],
  customer_support: ['الطلبات والمرتجعات والتقييمات ورسائل العملاء', 'Orders, returns, reviews and customer messages'],
  accountant: ['التقارير المالية مع الاطلاع على الطلبات', 'Financial reports, with view access to orders'],
  custom: ['اختر الصلاحيات بنفسك', 'Pick the permissions yourself'],
};

export const roleLabel = (role, lang = 'ar') => {
  const pair = ROLE_LABELS[String(role || '').toLowerCase()];
  return pair ? pair[lang === 'ar' ? 0 : 1] : String(role || '');
};

export const defaultPermissionsFor = (role) => normalizePermissions(ROLE_PRESETS[role] || {});

// ---- Normalising and editing ---------------------------------------------------------------------------------------

const orderedActions = (module, actions) => module.actions.filter((action) => actions.has(action));

/**
 * Any stored shape -> the canonical { module: [actions] }. Accepts that object, a list of "module.action" strings
 * or { module: { read: true, ... } }. Unknown modules / actions are dropped, `read` is added when another action
 * is present, and modules that end up with nothing are removed.
 */
export function normalizePermissions(value) {
  const sets = new Map();
  const add = (key, action) => {
    if (!MODULE_BY_KEY[key] || !MODULE_BY_KEY[key].actions.includes(action)) return;
    if (!sets.has(key)) sets.set(key, new Set());
    sets.get(key).add(action);
  };
  // "orders.view" is the API's key; "orders.read" is the editor's own spelling. `users` is the API's alias of customers.
  const addKey = (entry) => {
    const [rawKey, rawAction] = String(entry).split('.');
    const key = rawKey === 'users' ? 'customers' : rawKey;
    add(key, rawAction === 'view' ? 'read' : rawAction);
  };
  const addAction = (key, action) => add(key === 'users' ? 'customers' : key, action === 'view' ? 'read' : String(action));
  if (Array.isArray(value)) {
    value.forEach(addKey);
  } else if (value && typeof value === 'object') {
    Object.entries(value).forEach(([key, actions]) => {
      if (Array.isArray(actions)) actions.forEach((action) => addAction(key, String(action)));
      else if (actions && typeof actions === 'object') Object.entries(actions).forEach(([action, on]) => { if (on === true || on === 1 || on === '1') addAction(key, action); });
    });
  }
  const result = {};
  PERMISSION_MODULES.forEach((module) => {
    const set = sets.get(module.key);
    if (!set || !set.size) return;
    if (module.actions.includes('read')) set.add('read');
    result[module.key] = orderedActions(module, set);
  });
  return result;
}

export const hasPermission = (permissions, key, action) => Boolean(permissions?.[key]?.includes(action));

/** Ticks / unticks one action, keeping `read` as the gate. Returns a new object. */
export function togglePermission(permissions, key, action, on) {
  const module = MODULE_BY_KEY[key];
  if (!module || !module.actions.includes(action)) return normalizePermissions(permissions);
  const set = new Set(permissions?.[key] || []);
  if (on) {
    set.add(action);
    if (module.actions.includes('read')) set.add('read');
  } else if (action === 'read') {
    set.clear();
  } else {
    set.delete(action);
  }
  const next = { ...normalizePermissions(permissions) };
  if (set.size) next[key] = orderedActions(module, set);
  else delete next[key];
  return next;
}

/** Ticks / unticks a whole module (every action it offers). */
export function toggleModule(permissions, key, on) {
  const module = MODULE_BY_KEY[key];
  const next = { ...normalizePermissions(permissions) };
  if (!module) return next;
  if (on) next[key] = [...module.actions];
  else delete next[key];
  return next;
}

/** Ticks / unticks every module of a group. */
export function toggleGroup(permissions, groupKey, on) {
  const group = PERMISSION_GROUPS.find((entry) => entry.key === groupKey);
  return (group?.modules || []).reduce((acc, module) => toggleModule(acc, module.key, on), normalizePermissions(permissions));
}

export const moduleState = (permissions, key) => {
  const module = MODULE_BY_KEY[key];
  const count = permissions?.[key]?.length || 0;
  if (!module || !count) return 'none';
  return count >= module.actions.length ? 'all' : 'some';
};

export const countModules = (permissions) => Object.keys(normalizePermissions(permissions)).length;

/** Same permission sets? (used to tell whether the admin changed the preset of the chosen role). */
export const samePermissions = (a, b) => JSON.stringify(normalizePermissions(a)) === JSON.stringify(normalizePermissions(b));

/** The API's key list for a permission set: ['orders.view', ...] in the registry order. */
export const toPermissionKeys = (permissions) => PERMISSION_MODULES
  .filter((module) => normalizePermissions(permissions)[module.key]?.includes('read'))
  .map((module) => module.apiKey);

/**
 * What the API receives as `permissions`: the list of keys. A super admin has everything on the server, so nothing is
 * sent for it (the API answers 500 when asked to attach keys that are not registered for the account's guard).
 */
export const toPermissionsPayload = (role, permissions) => (role === 'super_admin' ? [] : toPermissionKeys(permissions));
