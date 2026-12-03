<template>
  <div class="customer-page">
    <!-- Header: back, avatar, name + status, email | phone -->
    <div class="profile-header">
      <div class="profile-identity">
        <router-link to="/admin/customers" class="back-btn" :aria-label="tx('رجوع للعملاء', 'Back to customers')">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
        </router-link>
        <div class="profile-avatar">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
        </div>
        <div class="profile-text">
          <div class="profile-name-row">
            <h2 class="profile-name">{{ customer?.name || (loading ? '…' : '—') }}</h2>
            <span v-if="customer" :class="['status-pill', customer.is_active ? 'active' : 'inactive']">{{ customer.is_active ? tx('نشط', 'Active') : tx('غير نشط', 'Inactive') }}</span>
          </div>
          <p v-if="customer" class="profile-contact">
            <bdi dir="ltr">{{ customer.phone || '—' }}</bdi> | <bdi dir="ltr">{{ customer.email || '—' }}</bdi>
          </p>
        </div>
      </div>
    </div>

    <div v-if="error" class="state-box error">{{ error }}</div>

    <template v-else>
      <!-- Stat cards -->
      <div class="stats-grid" data-testid="customer-stats">
        <div class="stat-card">
          <span class="stat-label">{{ tx('إجمالي الطلبات', 'Total orders') }}</span>
          <strong class="stat-value">{{ loading ? '…' : stats.ordersCount }}</strong>
        </div>
        <div class="stat-card">
          <span class="stat-label">{{ tx('إجمالي الإنفاق', 'Total spent') }}</span>
          <strong class="stat-value"><bdi dir="ltr">{{ loading ? '…' : formatPrice(stats.totalSpent) }}</bdi> <small>{{ cur }}</small></strong>
        </div>
        <div class="stat-card">
          <span class="stat-label">{{ tx('المدينة', 'City') }}</span>
          <strong class="stat-value">{{ loading ? '…' : (stats.city || '—') }}</strong>
        </div>
        <div class="stat-card">
          <span class="stat-label">{{ tx('تاريخ الانضمام', 'Joined') }}</span>
          <strong class="stat-value"><bdi dir="ltr">{{ loading ? '…' : (stats.joined || '—') }}</bdi></strong>
        </div>
      </div>

      <!-- Tabs -->
      <div class="tabs-bar" role="tablist">
        <button v-for="tab in tabs" :key="tab.key" type="button" role="tab" class="tab-btn" :class="{ active: activeTab === tab.key }" :aria-selected="activeTab === tab.key" :data-testid="`tab-${tab.key}`" @click="activeTab = tab.key">
          <span class="tab-icon" aria-hidden="true">
            <svg v-if="tab.key === 'orders'" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>
            <svg v-else-if="tab.key === 'addresses'" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>
            <svg v-else-if="tab.key === 'wallet'" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 12V8H6a2 2 0 0 1 0-4h12v4"/><path d="M4 6v12a2 2 0 0 0 2 2h14v-4"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/></svg>
            <svg v-else-if="tab.key === 'wishlist'" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21.2l7.8-7.7 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>
            <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
          </span>
          <span>{{ tab.label }}</span>
          <span class="tab-count">{{ tab.count }}</span>
        </button>
      </div>

      <div v-if="loading" class="state-box">{{ tx('جاري التحميل...', 'Loading...') }}</div>

      <!-- سجل الطلبات -->
      <div v-else-if="activeTab === 'orders'" class="table-card" data-testid="panel-orders">
        <div v-if="orders.length" class="col-toolbar"><ColumnPicker table-key="customer-orders" /></div>
        <table v-if="orders.length" class="data-table" data-col-key="customer-orders">
          <thead>
            <tr>
              <th class="text-start">{{ tx('رقم الطلب', 'Order number') }}</th>
              <th>{{ tx('التاريخ', 'Date') }}</th>
              <th>{{ tx('المنتجات', 'Products') }}</th>
              <th>{{ tx('المبلغ', 'Amount') }}</th>
              <th>{{ tx('الحالة', 'Status') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="order in orders" :key="order.id">
              <td class="text-start"><router-link class="order-link" :to="{ path: '/admin/orders', query: { search: order.number } }"><bdi dir="ltr">{{ order.number }}</bdi></router-link></td>
              <td><bdi dir="ltr">{{ order.date }}</bdi></td>
              <td>{{ order.itemsCount }}</td>
              <td><bdi dir="ltr">{{ formatPrice(order.total) }}</bdi> {{ cur }}</td>
              <td><span :class="['order-status', order.status]">{{ order.statusLabel }}</span></td>
            </tr>
          </tbody>
        </table>
        <p v-else class="empty-text">{{ tx('لا توجد طلبات لهذا العميل.', 'This customer has no orders.') }}</p>
      </div>

      <!-- عناوين الشحن -->
      <div v-else-if="activeTab === 'addresses'" data-testid="panel-addresses">
        <div v-if="addresses.length" class="address-grid">
          <div v-for="address in addresses" :key="address.id" class="address-card" :class="{ default: address.isDefault }">
            <div class="address-head">
              <span class="address-title">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>
                {{ address.title || tx('عنوان', 'Address') }}
              </span>
              <span v-if="address.isDefault" class="default-pill">{{ tx('افتراضي', 'Default') }}</span>
            </div>
            <p class="address-line">{{ address.address }}</p>
            <p v-if="address.notes" class="address-notes">{{ address.notes }}</p>
            <div class="address-meta">
              <span>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>
                {{ [address.city, address.area].filter(Boolean).join(' · ') || '—' }}
              </span>
              <span>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
                <bdi dir="ltr">{{ address.phone || '—' }}</bdi>
              </span>
            </div>
          </div>
        </div>
        <div v-else class="table-card"><p class="empty-text">{{ tx('لا توجد عناوين شحن لهذا العميل.', 'This customer has no shipping addresses.') }}</p></div>
      </div>

      <!-- المحفظة -->
      <div v-else-if="activeTab === 'wallet'" class="wallet-panel" data-testid="panel-wallet">
        <div v-if="walletLoading" class="state-box" data-testid="wallet-loading">{{ tx('جاري تحميل المحفظة...', 'Loading the wallet...') }}</div>
        <div v-else-if="walletError" class="state-box error" data-testid="wallet-error">
          {{ walletError }}
          <button type="button" class="retry-btn" data-testid="wallet-retry" @click="loadWallet(true)">{{ tx('إعادة المحاولة', 'Retry') }}</button>
        </div>
        <template v-else-if="wallet">
          <div class="wallet-cards" data-testid="wallet-cards">
            <div class="wallet-card balance">
              <span class="stat-label">{{ tx('الرصيد الحالي', 'Current balance') }}</span>
              <strong class="stat-value" data-testid="wallet-balance"><bdi dir="ltr">{{ formatPrice(wallet.balance) }}</bdi> <small>{{ cur }}</small></strong>
            </div>
            <div class="wallet-card">
              <span class="stat-label">{{ tx('مبالغ مرتجعات معلّقة', 'Pending refunds') }}</span>
              <strong class="stat-value" data-testid="wallet-pending"><bdi dir="ltr">{{ formatPrice(wallet.pendingRefunds) }}</bdi> <small>{{ cur }}</small></strong>
            </div>
            <div class="wallet-card">
              <span class="stat-label">{{ tx('إجمالي الإيداعات', 'Total deposited') }}</span>
              <strong class="stat-value" data-testid="wallet-deposited"><bdi dir="ltr">{{ formatPrice(wallet.totalDeposited) }}</bdi> <small>{{ cur }}</small></strong>
            </div>
            <div class="wallet-card">
              <span class="stat-label">{{ tx('إجمالي المصروف', 'Total spent') }}</span>
              <strong class="stat-value" data-testid="wallet-spent"><bdi dir="ltr">{{ formatPrice(wallet.totalSpent) }}</bdi> <small>{{ cur }}</small></strong>
            </div>
            <div class="wallet-card">
              <span class="stat-label">{{ tx('إجمالي المسترد', 'Total refunded') }}</span>
              <strong class="stat-value" data-testid="wallet-refunded"><bdi dir="ltr">{{ formatPrice(wallet.totalRefunded) }}</bdi> <small>{{ cur }}</small></strong>
            </div>
          </div>

          <div class="table-card">
            <div class="wallet-head">
              <h3 class="wallet-title">{{ tx('سجل المعاملات', 'Transaction history') }}</h3>
              <button type="button" class="add-btn" data-testid="wallet-add" @click="showWalletDialog = true">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                {{ tx('إضافة معاملة', 'Add transaction') }}
              </button>
            </div>
            <div v-if="wallet.transactions.length" class="col-toolbar"><ColumnPicker table-key="customer-wallet" /></div>
            <table v-if="wallet.transactions.length" class="data-table" data-col-key="customer-wallet">
              <thead>
                <tr>
                  <th class="text-start">{{ tx('التاريخ', 'Date') }}</th>
                  <th>{{ tx('النوع', 'Type') }}</th>
                  <th>{{ tx('المبلغ', 'Amount') }}</th>
                  <th>{{ tx('الرصيد قبل', 'Balance before') }}</th>
                  <th>{{ tx('الرصيد بعد', 'Balance after') }}</th>
                  <th class="text-start">{{ tx('السبب', 'Reason') }}</th>
                  <th>{{ tx('بواسطة', 'By') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in wallet.transactions" :key="row.id" data-testid="wallet-row">
                  <td class="text-start"><bdi dir="ltr">{{ row.date }} {{ row.time }}</bdi></td>
                  <td>
                    <span :class="['type-pill', row.direction]" data-testid="wallet-row-type">{{ transactionTypeLabel(row.type, locale) }}</span>
                    <span v-if="row.settledFromPending" class="settled-tag" data-testid="wallet-row-settled" :title="tx('أُضيف للرصيد بعد أن كان استردادًا معلّقًا', 'Added to the balance after being a pending refund')">✓ {{ tx('تمت التسوية', 'Settled') }}</span>
                  </td>
                  <td>
                    <span :class="['amount', row.direction]" data-testid="wallet-row-amount"><bdi dir="ltr">{{ amountSign(row) }}{{ formatPrice(row.amount) }}</bdi> {{ cur }}</span>
                    <small v-if="row.direction === 'pending'" class="amount-note">{{ tx('لم يُضف للرصيد', 'Not in the balance') }}</small>
                  </td>
                  <td><bdi dir="ltr">{{ formatPrice(row.balanceBefore) }}</bdi></td>
                  <td><bdi dir="ltr">{{ formatPrice(row.balanceAfter) }}</bdi></td>
                  <td class="text-start comment-cell">
                    {{ row.reason || '—' }}
                    <router-link v-if="row.referenceType === 'return' && row.referenceId" :to="`/admin/returns/${row.referenceId}`" class="ref-link" data-testid="wallet-row-return">{{ tx('عرض المرتجع', 'View return') }} #{{ row.referenceId }}</router-link>
                  </td>
                  <td>{{ row.adminName || '—' }}</td>
                </tr>
              </tbody>
            </table>
            <p v-else class="empty-text" data-testid="wallet-empty">{{ tx('لا توجد معاملات على هذه المحفظة بعد.', 'This wallet has no transactions yet.') }}</p>
          </div>
        </template>
        <WalletTransactionDialog :open="showWalletDialog" :customer="customer" :balance="wallet?.balance ?? 0" :currency="cur" @close="showWalletDialog = false" @done="onWalletSaved" />
      </div>

      <!-- المفضلة -->
      <div v-else-if="activeTab === 'wishlist'" class="table-card" data-testid="panel-wishlist">
        <div v-if="wishlistLoading" class="state-box flat" data-testid="wishlist-loading">{{ tx('جاري تحميل المفضلة...', 'Loading favourites...') }}</div>
        <div v-else-if="wishlistError" class="state-box flat error" data-testid="wishlist-error">
          {{ wishlistError }}
          <button type="button" class="retry-btn" data-testid="wishlist-retry" @click="loadWishlist(true)">{{ tx('إعادة المحاولة', 'Retry') }}</button>
        </div>
        <div v-else-if="wishlist.length" class="col-toolbar"><ColumnPicker table-key="customer-wishlist" /></div>
        <table v-if="!wishlistLoading && !wishlistError && wishlist.length" class="data-table" data-col-key="customer-wishlist">
          <thead>
            <tr>
              <th class="text-start">{{ tx('المنتج', 'Product') }}</th>
              <th>{{ tx('التصنيف', 'Category') }}</th>
              <th>{{ tx('السعر', 'Price') }}</th>
              <th>{{ tx('تاريخ الإضافة', 'Added on') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in wishlist" :key="item.id" data-testid="wishlist-row">
              <td class="text-start">
                <span class="wish-product">
                  <img v-if="item.image" :src="item.image" :alt="item.productName" class="wish-thumb" />
                  <span class="wish-name">
                    {{ item.productName || '—' }}
                    <small v-if="!item.available" class="wish-off">{{ tx('غير متاح', 'Unavailable') }}</small>
                  </span>
                </span>
              </td>
              <td>{{ item.categoryName || '—' }}</td>
              <td>
                <bdi dir="ltr">{{ formatPrice(item.price) }} {{ cur }}</bdi>
                <del v-if="item.hasDiscount && item.originalPrice > item.price" class="wish-old"><bdi dir="ltr">{{ formatPrice(item.originalPrice) }}</bdi></del>
              </td>
              <td><bdi dir="ltr">{{ item.date || '—' }}</bdi></td>
            </tr>
          </tbody>
        </table>
        <p v-if="!wishlistLoading && !wishlistError && !wishlist.length" class="empty-text" data-testid="wishlist-empty">{{ tx('لا توجد منتجات في مفضلة هذا العميل.', 'This customer has no favourites.') }}</p>
      </div>

      <!-- التقييمات -->
      <div v-else class="table-card" data-testid="panel-reviews">
        <div v-if="reviews.length" class="col-toolbar"><ColumnPicker table-key="customer-reviews" /></div>
        <table v-if="reviews.length" class="data-table" data-col-key="customer-reviews">
          <thead>
            <tr>
              <th class="text-start">{{ tx('المنتج', 'Product') }}</th>
              <th>{{ tx('التقييم', 'Rating') }}</th>
              <th>{{ tx('التعليق', 'Comment') }}</th>
              <th>{{ tx('التاريخ', 'Date') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="review in reviews" :key="review.id">
              <td class="text-start">{{ review.productName || '—' }}</td>
              <td>
                <span class="stars" :aria-label="`${review.rating} / 5`" dir="ltr">
                  <span v-for="n in 5" :key="n" :class="['star', { on: n <= review.rating }]">★</span>
                </span>
              </td>
              <td class="comment-cell">{{ review.comment || '—' }}</td>
              <td><bdi dir="ltr">{{ review.date }}</bdi></td>
            </tr>
          </tbody>
        </table>
        <p v-else class="empty-text">{{ tx('لا توجد تقييمات لهذا العميل.', 'This customer has no reviews.') }}</p>
      </div>
    </template>
  </div>
</template>

<script setup>
import ColumnPicker from '../components/ColumnPicker.vue';
import WalletTransactionDialog from '../components/WalletTransactionDialog.vue';
import { useCurrencyLabel } from '../composables/useCurrencyLabel';
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useAdminText } from '../composables/useAdminText';
import adminManagementService from '../application/adminManagementService';
import adminOrderService from '../application/adminOrderService';
import { customerAddresses, customerOrders, customerReviews, customerStats } from '../domain/customers/customerProfile';
import { transactionTypeLabel, walletLoadErrorText } from '../domain/customers/wallet';
import { useAdminAccess } from '../composables/useAdminAccess';

const { tx, locale } = useAdminText();
const { can } = useAdminAccess();
const { cur } = useCurrencyLabel();
const route = useRoute();

const customer = ref(null);
const allOrders = ref([]);
const allReviews = ref([]);
const loading = ref(true);
const error = ref('');
const activeTab = ref('orders');

// The wallet and the favourites have their own endpoints. They load with the page, at the same time as the customer
// (no tab has to be opened first), and again on retry; a failing one never blocks the rest of the page.
const wallet = ref(null);
const walletLoading = ref(false);
const walletError = ref('');
const walletLoaded = ref(false);
const showWalletDialog = ref(false);
const wishlist = ref([]);
const wishlistLoading = ref(false);
const wishlistError = ref('');
const wishlistLoaded = ref(false);

const formatPrice = (value) => Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const orders = computed(() => (customer.value ? customerOrders(customer.value, allOrders.value) : []));
const addresses = computed(() => (customer.value ? customerAddresses(customer.value) : []));
const reviews = computed(() => (customer.value ? customerReviews(customer.value, allReviews.value) : []));
const stats = computed(() => customerStats(customer.value || {}, orders.value, addresses.value));

const tabs = computed(() => [
  { key: 'orders', label: tx('سجل الطلبات', 'Order history'), count: orders.value.length },
  { key: 'addresses', label: tx('عناوين الشحن', 'Shipping addresses'), count: addresses.value.length },
  { key: 'wallet', label: tx('المحفظة', 'Wallet'), count: wallet.value ? wallet.value.transactionsTotal : 0 },
  { key: 'wishlist', label: tx('المفضلة', 'Favourites'), count: wishlist.value.length },
  { key: 'reviews', label: tx('التقييمات', 'Reviews'), count: reviews.value.length },
]);

// One request for the customer (orders, addresses and reviews), plus the orders and reviews lists that
// fill in what the customer record leaves out (each order's items, each review's product).
const customerId = computed(() => String(route.params.id || ''));

const load = async (id) => {
  loading.value = true;
  error.value = '';
  // Everything on the page starts at once: the wallet and the favourites only need the id from the address.
  loadWallet();
  loadWishlist();
  try {
    const [user, ordersList, reviewsList] = await Promise.all([
      adminManagementService.getUser(id),
      can('/admin/orders') ? adminOrderService.listOrders().catch(() => []) : Promise.resolve([]),
      can('/admin/reviews') ? adminManagementService.listReviews({}).catch(() => []) : Promise.resolve([]),
    ]);
    customer.value = user;
    allOrders.value = ordersList;
    allReviews.value = reviewsList;
  } catch (err) {
    customer.value = null;
    error.value = err.response?.status === 404 ? tx('العميل غير موجود.', 'Customer not found.') : tx('فشل تحميل بيانات العميل.', 'Failed to load the customer.');
  } finally {
    loading.value = false;
  }
};

const loadWallet = async (force = false) => {
  const id = customerId.value;
  if (!id || (!force && (walletLoaded.value || walletLoading.value))) return;
  walletLoading.value = true;
  walletError.value = '';
  try {
    const result = await adminManagementService.getUserWallet(id);
    if (customerId.value !== id) return;
    wallet.value = result;
    walletLoaded.value = true;
  } catch (err) {
    if (customerId.value !== id) return;
    wallet.value = null;
    walletError.value = walletLoadErrorText(err, locale.value);
  } finally {
    if (customerId.value === id) walletLoading.value = false;
  }
};

const loadWishlist = async (force = false) => {
  const id = customerId.value;
  if (!id || (!force && (wishlistLoaded.value || wishlistLoading.value))) return;
  wishlistLoading.value = true;
  wishlistError.value = '';
  try {
    const result = await adminManagementService.listUserWishlist(id);
    if (customerId.value !== id) return;
    wishlist.value = result;
    wishlistLoaded.value = true;
  } catch (err) {
    if (customerId.value !== id) return;
    wishlist.value = [];
    wishlistError.value = err.response?.status === 403 ? tx('ليست لديك صلاحية لعرض المفضلة.', 'You do not have permission to view favourites.') : tx('فشل تحميل المفضلة.', 'Failed to load favourites.');
  } finally {
    if (customerId.value === id) wishlistLoading.value = false;
  }
};

// The save answers with the new balance but not the history, so the history is read again from the server.
// A pending refund did not change the balance, so it gets no + / − sign.
const amountSign = (row) => (row.direction === 'debit' ? '−' : row.direction === 'credit' ? '+' : '');

const onWalletSaved = () => {
  showWalletDialog.value = false;
  loadWallet(true);
};

const reset = () => {
  wallet.value = null; walletLoaded.value = false; walletError.value = ''; walletLoading.value = false; showWalletDialog.value = false;
  wishlist.value = []; wishlistLoaded.value = false; wishlistError.value = ''; wishlistLoading.value = false;
};

// Opening the tab tries again only when the first load failed (a running or finished load is not repeated).
watch(activeTab, (tab) => { if (tab === 'wallet') loadWallet(); else if (tab === 'wishlist') loadWishlist(); });

onMounted(() => load(route.params.id));
watch(() => route.params.id, (id) => { if (id) { reset(); activeTab.value = 'orders'; load(id); } });
</script>

<style scoped>
.customer-page { display: flex; flex-direction: column; gap: 1.5rem; direction: inherit; font-family: 'IBM Plex Sans Arabic', sans-serif; padding-bottom: 3rem; }

.profile-header { display: flex; align-items: center; justify-content: space-between; }
.profile-identity { display: flex; align-items: center; gap: 0.9rem; }
.back-btn { width: 34px; height: 34px; border-radius: 8px; display: flex; align-items: center; justify-content: center; color: #6b7280; text-decoration: none; }
.back-btn:hover { background: #f3f4f6; color: #111827; }
.profile-avatar { width: 48px; height: 48px; border-radius: 50%; background: #fdf2f8; color: #660033; display: flex; align-items: center; justify-content: center; }
.profile-name-row { display: flex; align-items: center; gap: 0.6rem; }
.profile-name { margin: 0; font-size: 1.25rem; font-weight: 800; color: #111827; }
.profile-contact { margin: 0.2rem 0 0; color: #6b7280; font-size: 0.85rem; }
.status-pill { font-size: 0.7rem; font-weight: 700; padding: 0.15rem 0.6rem; border-radius: 999px; }
.status-pill.active { background: #ecfdf5; color: #059669; }
.status-pill.inactive { background: #f3f4f6; color: #6b7280; }

.stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1rem; }
.stat-card { background: #fff; border: 1px solid #e5e7eb; border-radius: 12px; padding: 1.1rem 1.25rem; display: flex; flex-direction: column; gap: 0.9rem; box-shadow: 0 1px 3px rgba(0,0,0,0.03); }
.stat-label { font-size: 0.75rem; color: #4b5563; font-weight: 600; }
.stat-value { font-size: 1.5rem; font-weight: 700; color: #111827; text-align: left; }
.stat-value small { font-size: 0.8rem; color: #4b5563; font-weight: 600; }

.tabs-bar { display: flex; gap: 0.25rem; border-bottom: 1px solid #e5e7eb; }
.tab-btn { display: inline-flex; align-items: center; gap: 0.45rem; padding: 0.75rem 1rem; background: none; border: none; border-bottom: 2px solid transparent; margin-bottom: -1px; font-family: inherit; font-size: 0.88rem; font-weight: 600; color: #6b7280; cursor: pointer; }
.tab-btn.active { color: #660033; border-bottom-color: #660033; }
.tab-icon { display: inline-flex; }
.wish-product { display: inline-flex; align-items: center; gap: 0.6rem; }
.wish-thumb { width: 36px; height: 36px; border-radius: 8px; object-fit: cover; background: #f3f4f6; }
.wish-name { display: inline-flex; flex-direction: column; gap: 2px; font-weight: 600; color: #111827; }
.wish-off { color: #b45309; font-weight: 700; font-size: 0.7rem; }
.wish-old { margin-inline-start: 0.5rem; color: #9ca3af; font-size: 0.75rem; }
.state-box.flat { border: none; }
.retry-btn { display: block; margin: 0.8rem auto 0; padding: 0.45rem 1.1rem; border-radius: 8px; border: 1px solid #e5e7eb; background: #fff; color: #374151; font-family: inherit; font-weight: 700; font-size: 0.82rem; cursor: pointer; }
.wallet-panel { display: flex; flex-direction: column; gap: 1rem; }
.wallet-cards { display: grid; grid-template-columns: repeat(5, 1fr); gap: 1rem; }
.wallet-card { background: #fff; border: 1px solid #e5e7eb; border-radius: 12px; padding: 1rem 1.1rem; display: flex; flex-direction: column; gap: 0.8rem; box-shadow: 0 1px 3px rgba(0,0,0,0.03); }
.wallet-card.balance { background: #fdf2f8; border-color: #e9c5d6; }
.wallet-card.balance .stat-value { color: #660033; }
.wallet-card .stat-value { font-size: 1.2rem; }
.wallet-head { display: flex; align-items: center; justify-content: space-between; padding: 1rem 1.25rem; border-bottom: 1px solid #f3f4f6; }
.wallet-title { margin: 0; font-size: 0.95rem; font-weight: 800; color: #111827; }
.add-btn { display: inline-flex; align-items: center; gap: 0.4rem; padding: 0.5rem 1rem; border-radius: 8px; border: none; background: #660033; color: #fff; font-family: inherit; font-weight: 700; font-size: 0.82rem; cursor: pointer; }
.add-btn:hover { background: #4d0026; }
.type-pill { display: inline-block; padding: 0.2rem 0.65rem; border-radius: 999px; font-size: 0.72rem; font-weight: 700; }
.type-pill.credit { background: #ecfdf5; color: #059669; }
.type-pill.debit { background: #fef2f2; color: #dc2626; }
.amount { font-weight: 700; }
.amount.credit { color: #059669; }
.amount.debit { color: #dc2626; }
.type-pill.pending { background: #fffbeb; color: #b45309; }
.amount.pending { color: #b45309; }
.amount-note { display: block; margin-top: 2px; font-size: 0.68rem; font-weight: 600; color: #92400e; }
.settled-tag { display: inline-block; margin-inline-start: 0.35rem; padding: 0.1rem 0.45rem; border-radius: 999px; background: #f3f4f6; color: #4b5563; font-size: 0.66rem; font-weight: 700; white-space: nowrap; }
.ref-link { display: block; margin-top: 3px; font-size: 0.75rem; font-weight: 700; color: #660033; text-decoration: none; }
.ref-link:hover { text-decoration: underline; }
.tab-count { min-width: 20px; height: 20px; padding: 0 6px; border-radius: 999px; background: #f3f4f6; color: #6b7280; font-size: 0.7rem; display: inline-flex; align-items: center; justify-content: center; }
.tab-btn.active .tab-count { background: #fdf2f8; color: #660033; }

.table-card { background: #fff; border: 1px solid #e5e7eb; border-radius: 12px; overflow-x: auto; }
.data-table { width: 100%; border-collapse: collapse; }
.data-table th, .data-table td { padding: 0.95rem 1.25rem; border-bottom: 1px solid #f3f4f6; text-align: center; font-size: 0.85rem; color: #374151; }
.data-table th { background: #f9fafb; font-size: 0.75rem; font-weight: 700; color: #6b7280; }
.data-table tbody tr:last-child td { border-bottom: none; }
.text-start { text-align: start !important; }
.order-link { color: #660033; font-weight: 700; text-decoration: none; }
.order-link:hover { text-decoration: underline; }
.order-status { display: inline-block; padding: 0.2rem 0.65rem; border-radius: 999px; font-size: 0.72rem; font-weight: 700; background: #eff6ff; color: #2563eb; }
.order-status.delivered, .order-status.completed { background: #ecfdf5; color: #059669; }
.order-status.cancelled { background: #fef2f2; color: #dc2626; }
.order-status.pending { background: #fffbeb; color: #b45309; }
.comment-cell { max-width: 360px; }
.stars { display: inline-flex; gap: 2px; font-size: 1rem; }
.star { color: #d1d5db; }
.star.on { color: #f59e0b; }

.address-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 1rem; }
.address-card { background: #fff; border: 1px solid #e5e7eb; border-radius: 12px; padding: 1.1rem 1.25rem; display: flex; flex-direction: column; gap: 0.75rem; }
.address-card.default { border: 2px solid #e9c5d6; }
.address-head { display: flex; align-items: center; justify-content: space-between; }
.address-title { display: inline-flex; align-items: center; gap: 0.4rem; font-weight: 700; color: #111827; }
.address-title svg { color: #660033; }
.default-pill { font-size: 0.7rem; font-weight: 700; padding: 0.15rem 0.6rem; border-radius: 999px; background: #fdf2f8; color: #660033; }
.address-line { margin: 0; color: #111827; font-size: 0.9rem; }
.address-notes { margin: 0; color: #6b7280; font-size: 0.8rem; }
.address-meta { display: flex; gap: 1rem; color: #6b7280; font-size: 0.78rem; }
.address-meta span { display: inline-flex; align-items: center; gap: 0.3rem; }

.state-box { background: #fff; border: 1px solid #e5e7eb; border-radius: 12px; padding: 2.5rem 1rem; text-align: center; color: #6b7280; }
.state-box.error { color: #dc2626; }
.empty-text { margin: 0; padding: 2.5rem 1rem; text-align: center; color: #6b7280; }

@media (max-width: 1024px) { .stats-grid { grid-template-columns: repeat(2, 1fr); } .wallet-cards { grid-template-columns: repeat(3, 1fr); } }
@media (max-width: 640px) {
  .stats-grid, .address-grid, .wallet-cards { grid-template-columns: 1fr; }
  .tabs-bar { overflow-x: auto; }
  .tab-btn { white-space: nowrap; }
}
</style>
