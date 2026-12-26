import { createRouter, createWebHistory } from 'vue-router';
// Every screen loads on demand: the login page downloads only its own code, and the admin shell (AppLayout, the
// sidebar, the notifications, Font Awesome) loads after signing in (QA 2026-12-02: 10 JS + 10 CSS before login).
const LoginView = () => import('../views/LoginView.vue');
const AppLayout = () => import('../components/AppLayout.vue');
const NotFoundView = () => import('../views/NotFoundView.vue');
import { trackPageView } from '../utils/metaPixel.js';
import { setRouter } from '../config/axios.js';
import { hasValidAdminSession } from '../utils/adminSecurity.js';
import { editorRoutes } from '../composables/useEditorRoute.js';
import { ensureAdminAccess } from '../composables/useAdminAccess.js';
import { canOpenPath, firstAllowedPath } from '../domain/admins/access.js';

const routes = [
  { path: '/', redirect: '/admin/dashboard' },
  { path: '/admin/login', name: 'Login', component: LoginView },
  {
    path: '/admin',
    component: AppLayout,
    meta: { requiresAuth: true },
    children: [
      { path: '', redirect: '/admin/dashboard' },
      { path: 'dashboard', name: 'Dashboard', component: () => import('../views/DashboardView.vue') },
      ...editorRoutes('categories', 'Categories', () => import('../views/CategoriesView.vue')),
      ...editorRoutes('brands', 'Brands', () => import('../views/BrandsView.vue')),
      ...editorRoutes('addons', 'Addons', () => import('../views/AddonsView.vue')),
      // Attributes: the attribute form and the value form each have their own page.
      ...(() => {
        const attributesView = () => import('../views/AttributesView.vue');
        const meta = { pagePath: '/admin/attributes' };
        return [
          ...editorRoutes('attributes', 'Attributes', attributesView),
          { path: 'attributes/values/new', name: 'AttributeValueNew', component: attributesView, meta },
          { path: 'attributes/values/:id/edit', name: 'AttributeValueEdit', component: attributesView, meta },
          // QA 2026-12-12: /admin/attributes/:id/values was a 404. It opens that attribute's values.
          { path: 'attributes/:id(\\d+)/values', name: 'AttributeValues', component: attributesView, meta },
        ];
      })(),
      // The add / edit pages are views of the products screen with their own URL (refresh keeps you on them).
      { path: 'products', name: 'Products', component: () => import('../views/ProductsView.vue'), meta: { pagePath: '/admin/products' } },
      { path: 'products/new', name: 'ProductNew', component: () => import('../views/ProductsView.vue'), meta: { pagePath: '/admin/products' } },
      { path: 'products/:id/edit', name: 'ProductEdit', component: () => import('../views/ProductsView.vue'), meta: { pagePath: '/admin/products' } },
      // Every add / edit form has its own page: <list>/new and <list>/:id/edit (see useEditorRoute).
      { path: 'integrations', name: 'Integrations', component: () => import('../views/DataFeedsView.vue') },
      { path: 'data-feeds', redirect: '/admin/integrations' },
      { path: 'orders', name: 'Orders', component: () => import('../views/OrdersView.vue') },
      { path: 'returns', name: 'Returns', component: () => import('../views/ReturnsView.vue') },
      { path: 'returns/:id', name: 'ReturnDetail', component: () => import('../views/ReturnDetailView.vue') },
      { path: 'reviews', name: 'Reviews', component: () => import('../views/ReviewsView.vue') },
      { path: 'customers', name: 'Customers', component: () => import('../views/CustomersView.vue') },
      { path: 'customers/:id', name: 'CustomerDetail', component: () => import('../views/CustomerDetailView.vue') },
      // Keep the old URL as a compatibility redirect, but use the Tijara
      // discount-codes screen/API as the single Admin destination.
      { path: 'coupons', redirect: '/admin/discounts' },
      ...editorRoutes('discounts', 'DiscountCodes', () => import('../views/DiscountsView.vue'), { view: true }),
      ...editorRoutes('offers', 'Offers', () => import('../views/OfferManagementView.vue')),
      { path: 'promotions', redirect: '/admin/offers' },
      { path: 'payments', name: 'Payments', component: () => import('../views/PaymentsView.vue') },
      // Removed/unfinished pages (collector, driver notifications, bundles, dynamic pages, articles)
      // intentionally have no route: opening them directly falls through to the not-found page.
      { path: 'messages', name: 'Messages', component: () => import('../views/MessagesView.vue') },
      { path: 'inventory', name: 'Inventory', component: () => import('../views/InventoryView.vue') },
      { path: 'inventory/:id', name: 'InventoryProduct', component: () => import('../views/InventoryProductView.vue') },
      ...editorRoutes('admins', 'Admins', () => import('../views/AdminsView.vue')),
      { path: 'profile', name: 'Profile', component: () => import('../views/ProfileView.vue') },
      ...editorRoutes('sliders', 'Sliders', () => import('../views/SlidersView.vue')),
      // المدونة: posts and their categories (/v1/dashboard/blog-posts, /blog-categories).
      ...editorRoutes('blog', 'Blog', () => import('../views/BlogView.vue')),
      ...editorRoutes('blog-categories', 'BlogCategories', () => import('../views/BlogCategoriesView.vue')),
      // HIDDEN for now (branches): no route, the page code is kept. Uncomment this line and the menu entry to bring it back.
      // ...editorRoutes('branches', 'Branches', () => import('../views/BranchesView.vue')),
      // DISABLED: /dashboard/topics and /dashboard/permissions/{id} are not in the Postman collection (staging answers 404).
      // Admin permissions are edited on the admin's own page (/v1/dashboard/users). The page code is kept.
      // ...editorRoutes('topics', 'Topics', () => import('../views/TopicsView.vue')),
      // ...editorRoutes('permissions', 'Permissions', () => import('../views/PermissionsView.vue')),
      { path: 'financial-reports', name: 'FinancialReports', component: () => import('../views/FinancialReportsView.vue') },
      { path: 'accounts', redirect: '/admin/financial-reports' },
      // DISABLED until the backend ships this API (staging answers 404 and it is not in the Postman collection).
      // The page code is kept; uncomment the route to bring it back.
      // ...editorRoutes('countries', 'Countries', () => import('../views/CountriesView.vue')),
      ...editorRoutes('cities', 'Cities', () => import('../views/CitiesView.vue')),
      // HIDDEN for now (delivery areas): no route, the page code is kept. Uncomment this line and the menu entry to bring it back.
      // ...editorRoutes('areas', 'Areas', () => import('../views/AreasView.vue')),
      /* DISABLED until the backend ships this API (staging answers 404 and it is not in the Postman collection).
      The page code is kept; uncomment the route to bring it back.
      ...(() => {
        const shippingRatesView = () => import('../views/CityShippingRatesView.vue');
        return [
          ...editorRoutes('city-shipping-rates', 'CityShippingRates', shippingRatesView),
          { path: 'city-shipping-rates/bulk', name: 'CityShippingRatesBulk', component: shippingRatesView, meta: { pagePath: '/admin/city-shipping-rates' } },
        ];
      })(),
      */
      // DISABLED: /dashboard/activity-logs is not in the Postman collection (staging answers 404). The page code is kept.
      // { path: 'activity-log', name: 'ActivityLog', component: () => import('../views/ActivityLogsView.vue') },
      { path: 'settings', redirect: '/admin/settings/general' },
      // Each settings page edits one group of settings; SettingsView reads the group from the route.
      ...['general', 'homepage', 'producttabs', 'commerce', 'contact', 'location', 'branding', 'seo', 'about', 'status', 'preview'].map((section) => ({
        path: `settings/${section}`,
        name: `Settings-${section}`,
        component: () => import('../views/SettingsView.vue'),
        meta: { settingsSection: section },
      })),
      // Mobile app settings: each page saves only its own mobile_ keys (domain/mobileSettings.js).
      { path: 'mobile-settings', redirect: '/admin/mobile-settings/splash' },
      ...['splash', 'loading', 'currency'].map((section) => ({
        path: `mobile-settings/${section}`,
        name: `MobileSettings-${section}`,
        component: () => import('../views/MobileSettingsView.vue'),
        meta: { mobileSection: section },
      })),
      // The pages the app shows differently from the website: same forms, saved as the app's own keys.
      ...['homepage', 'producttabs', 'branding'].map((section) => ({
        path: `mobile-settings/${section}`,
        name: `MobileSettings-${section}`,
        component: () => import('../views/SettingsView.vue'),
        meta: { settingsSection: section, mobile: true },
      })),
      // Shared by the website and the app (General settings): old mobile addresses land on the one editor.
      ...['general', 'commerce', 'contact', 'location', 'about', 'privacy', 'terms', 'returns', 'faq', 'newsbar'].map((section) => ({
        path: `mobile-settings/${section}`,
        redirect: `/admin/settings/${section}`,
      })),
      // News bar lines (/v1/dashboard/new-paper-lines) and the uploaded site images (/v1/dashboard/site-images).
      ...editorRoutes('settings/newsbar', 'Settings-newsbar', () => import('../views/NewsLinesView.vue')),
      ...editorRoutes('settings/site-images', 'Settings-site-images', () => import('../views/SiteImagesView.vue')),
      { path: 'settings/careers', name: 'Settings-careers', component: () => import('../views/CareersView.vue') },
      { path: 'settings/contact-subjects', name: 'Settings-contact-subjects', component: () => import('../views/NamedListView.vue'), meta: { namedList: 'contactSubjects' } },
      { path: 'mobile-settings/onboarding', name: 'MobileSettings-onboarding', component: () => import('../views/OnboardingView.vue') },
      // Privacy policy and terms live in Firebase until the backend exposes them.
      { path: 'settings/privacy', name: 'Settings-privacy', component: () => import('../views/LegalPageView.vue'), meta: { legalPage: 'privacy' } },
      { path: 'settings/terms', name: 'Settings-terms', component: () => import('../views/LegalPageView.vue'), meta: { legalPage: 'terms' } },
      { path: 'settings/returns', name: 'Settings-returns', component: () => import('../views/LegalPageView.vue'), meta: { legalPage: 'returns' } },
      { path: 'settings/faq', name: 'Settings-faq', component: () => import('../views/LegalPageView.vue'), meta: { legalPage: 'faq' } },
      // Short addresses of the legal pages (the website's own paths), so a typed or shared link lands on the editor.
      { path: 'return-policy', redirect: '/admin/settings/returns' },
      { path: 'returns-policy', redirect: '/admin/settings/returns' },
      { path: 'faq', redirect: '/admin/settings/faq' },
      { path: 'privacy-policy', redirect: '/admin/settings/privacy' },
      { path: 'terms', redirect: '/admin/settings/terms' },
    ],
  },
  { path: '/:pathMatch(.*)*', name: 'AdminNotFound', component: NotFoundView },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, savedPosition) {
    return savedPosition || { top: 0, behavior: 'smooth' };
  },
});

setRouter(router);
if (import.meta.env?.DEV && typeof window !== 'undefined') window.__appRouter = router;

router.beforeEach(async (to) => {
  const isAdminAuthenticated = hasValidAdminSession();
  const requiresAuth = to.matched.some(record => record.meta.requiresAuth);
  if (requiresAuth && !isAdminAuthenticated) return '/admin/login';
  if (to.name === 'Login' && isAdminAuthenticated) {
    return firstAllowedPath(await ensureAdminAccess());
  }
  if (requiresAuth) {
    // Only the pages the API reports for this administrator open; anything else goes to their first allowed page.
    const access = await ensureAdminAccess();
    if (!canOpenPath(access, to.path)) {
      const home = firstAllowedPath(access);
      return home === to.path ? true : home;
    }
  }
  return true;
});

router.afterEach((to) => {
  trackPageView({
    page_path: to.fullPath,
    page_title: to.name ? String(to.name) : document.title,
  });
});

export default router;
