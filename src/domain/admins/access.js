// What the signed-in administrator may open, as the API reports it (GET /v1/dashboard/permissions).
//
// The API contract (Postman "Permissions" folder, checked against the stage server):
//   {
//     status: true,
//     data: {
//       user_id, name, role: 'super_admin' | 'admin',
//       is_super_admin: boolean,
//       permissions: ['orders.view', ...],            // flat keys, "<module>.view"
//       modules: [{ key: 'orders.view', module: 'orders', name_ar, name_en, can_view }],
//     },
//   }
//
// Rules the server enforces and this file mirrors (the server is the authority; this only decides what to SHOW):
//   - a super admin sees and does everything;
//   - any other administrator is "delegated": it sees only the modules whose key it holds, and a key gives FULL
//     CONTROL of its module (list, add, edit, delete). Despite the ".view" name, the stage server (2026-12-02) lets a
//     delegated admin create and delete with the key alone, and answers 403 without it;
//   - the administrators page (/admin/admins) is for the super admin only: on the server `customers.view` also opens
//     PUT /dashboard/users/{id}, which today lets a delegated admin turn itself into a super admin (a backend bug);
//   - the signed-in admin's own profile and the permissions endpoint need no key.

/** The keys the registry offers (GET /v1/dashboard/permissions/registry). */
export const PERMISSION_KEYS = [
  'overview.view', 'products.view', 'orders.view', 'customers.view', 'users.view', 'categories.view', 'attributes.view',
  'discount_codes.view', 'reports.view', 'offers.view', 'returns.view', 'reviews.view', 'contacts.view',
  'settings.view', 'sliders.view', 'site_images.view', 'locations.view', 'new_paper_lines.view', 'blog.view', 'brands.view',
];

// Dashboard page -> the keys that open it: any one of them, or all of them when the third item is 'all'.
// Matches the endpoints each page calls (checked against the stage API in tests/api/permissions.live.test.js).
export const ROUTE_PERMISSIONS = [
  ['/admin/dashboard', ['overview.view']],
  ['/admin/categories', ['categories.view']],
  ['/admin/brands', ['brands.view']],
  ['/admin/products', ['products.view']],
  // Add-ons are part of the products module (the registry has no key of their own).
  ['/admin/addons', ['products.view']],
  ['/admin/attributes', ['attributes.view']],
  // The stock screen lists products and reads the stock movements report.
  ['/admin/inventory', ['products.view', 'reports.view'], 'all'],
  ['/admin/integrations', ['products.view']],
  ['/admin/orders', ['orders.view']],
  ['/admin/returns', ['returns.view']],
  ['/admin/reviews', ['reviews.view']],
  ['/admin/customers', ['customers.view', 'users.view']],
  // No rule for /admin/admins: managing administrators and their permissions is for the super admin only.
  ['/admin/messages', ['contacts.view']],
  ['/admin/discounts', ['discount_codes.view']],
  ['/admin/offers', ['offers.view']],
  ['/admin/sliders', ['sliders.view']],
  ['/admin/blog', ['blog.view']],
  ['/admin/blog-categories', ['blog.view']],
  ['/admin/cities', ['locations.view']],
  ['/admin/areas', ['locations.view']],
  ['/admin/branches', ['locations.view']],
  ['/admin/financial-reports', ['reports.view']],
  // More specific settings pages first: the first prefix that matches wins.
  ['/admin/settings/newsbar', ['new_paper_lines.view']],
  ['/admin/settings/site-images', ['site_images.view']],
  ['/admin/settings', ['settings.view']],
  // The mobile app settings are site settings too (the same /v1/dashboard/settings endpoints).
  ['/admin/mobile-settings', ['settings.view']],
];

// Pages with no rule above (for example /admin/payments and /admin/admins) are for the super admin only.
// Pages every signed-in administrator may open.
const OPEN_PATHS = ['/admin/profile'];

// Where to land first, in the order of the sidebar.
const LANDING_ORDER = ROUTE_PERMISSIONS.map(([path]) => path);

const underPath = (path, base) => path === base || path.startsWith(`${base}/`);
// The path without query / hash, decoded, with "." / ".." segments resolved and no doubled or trailing slash, so that
// "/admin/profile/../orders" is judged as the orders page it really is.
const cleanPath = (path) => {
  let text = String(path || '').split(/[?#]/)[0];
  try { text = decodeURIComponent(text); } catch { /* keep the raw text */ }
  const parts = [];
  text.split(/[\\/]+/).forEach((part) => {
    if (part === '' || part === '.') return;
    if (part === '..') parts.pop();
    else parts.push(part);
  });
  // vue-router matches paths case-insensitively, so /ADMIN/Orders is the orders page too.
  return `/${parts.join('/').toLowerCase()}`;
};

/** An access object with nothing allowed (not signed in, or the API said nothing). */
export const NO_ACCESS = Object.freeze({ role: '', isSuperAdmin: false, permissions: Object.freeze([]), loaded: false });

/** The API answer (or its `data`) -> { role, isSuperAdmin, permissions: string[], loaded }. Anything odd -> NO_ACCESS. */
export function normalizeAccess(payload) {
  const data = payload && typeof payload === 'object' ? (payload.data && typeof payload.data === 'object' ? payload.data : payload) : null;
  if (!data) return { ...NO_ACCESS, permissions: [] };
  const role = String(data.role ?? '').toLowerCase();
  const isSuperAdmin = data.is_super_admin === true || data.is_super_admin === 1 || data.is_super_admin === '1';
  const granted = new Set();
  const add = (key) => {
    const text = String(key ?? '').trim();
    if (PERMISSION_KEYS.includes(text)) granted.add(text);
  };
  (Array.isArray(data.permissions) ? data.permissions : []).forEach(add);
  // `modules` carries can_view per key; a key listed there as not viewable never counts.
  (Array.isArray(data.modules) ? data.modules : []).forEach((module) => {
    if (module && module.can_view === true) add(module.key);
  });
  return { role, isSuperAdmin, permissions: PERMISSION_KEYS.filter((key) => granted.has(key)), loaded: true };
}

/** Does this access hold every one of the keys? (a non-empty list) */
export const hasAllPermissions = (access, keys) => {
  if (!access || !keys?.length) return false;
  if (access.isSuperAdmin) return true;
  const held = new Set(access.permissions || []);
  return keys.every((key) => held.has(key));
};

/** Does this access hold at least one of the keys? A super admin holds every key. */
export const hasAnyPermission = (access, keys) => {
  if (!access) return false;
  if (access.isSuperAdmin) return true;
  const held = new Set(access.permissions || []);
  return (keys || []).some((key) => held.has(key));
};

/**
 * What opens a dashboard path: { keys, mode: 'any' | 'all' }; null when the path needs nothing (every administrator).
 * An /admin page this table does not know needs a key nobody holds, so delegated admins are kept out (fail closed).
 */
export function requiredPermissions(path) {
  const target = cleanPath(path);
  if (OPEN_PATHS.some((open) => underPath(target, open))) return null;
  const entry = ROUTE_PERMISSIONS.find(([base]) => underPath(target, base));
  return entry ? { keys: entry[1], mode: entry[2] === 'all' ? 'all' : 'any' } : { keys: [], mode: 'any' };
}

/** May this administrator open the page at `path`? */
export function canViewPath(access, path) {
  const target = cleanPath(path);
  if (!target.startsWith('/admin')) return true;
  if (target === '/admin' || target === '/admin/login') return true;
  const needed = requiredPermissions(target);
  if (needed === null) return true;
  if (access?.isSuperAdmin) return true;
  return needed.mode === 'all' ? hasAllPermissions(access, needed.keys) : hasAnyPermission(access, needed.keys);
}

/** Is this an add / edit page (<list>/new, <list>/:id/edit)? */
export const isWritePath = (path) => /\/(new|[^/]+\/edit)$/.test(cleanPath(path));

/**
 * May this administrator create, change or delete on the module of `path`? A key is full control of its module, so
 * this is the same as being allowed to open the module. Without a path: only a super admin may change everything.
 */
export const canWrite = (access, path) => (path === undefined ? Boolean(access?.isSuperAdmin) : canViewPath(access, path));

/** May this administrator open this exact page, including the add / edit forms of the modules it holds? */
export function canOpenPath(access, path) {
  if (!canViewPath(access, path)) return false;
  return !isWritePath(path) || canWrite(access, path);
}

/** First page of the sidebar this administrator may open (their landing page); the profile when there is none. */
export function firstAllowedPath(access) {
  const open = LANDING_ORDER.find((path) => canViewPath(access, path));
  return open || '/admin/profile';
}

/**
 * The sidebar for this administrator: entries they cannot open are dropped, and a group with no page left goes too.
 * `items` is the full menu ({ route } entries and { children: [{ route }] } groups); the input is not changed.
 */
export function filterMenu(items, access) {
  return (items || []).reduce((kept, item) => {
    if (item.children) {
      const children = item.children.filter((child) => canViewPath(access, child.route));
      if (children.length) kept.push({ ...item, children });
    } else if (canViewPath(access, item.route)) {
      kept.push(item);
    }
    return kept;
  }, []);
}
