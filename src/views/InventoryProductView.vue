<script setup>
import DateInput from '../components/DateInput.vue';
import ColumnPicker from '../components/ColumnPicker.vue';
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useAdminText } from '../composables/useAdminText';
import RiyalAmount from '../components/RiyalAmount.vue';
import StockAdjustDialog from '../components/StockAdjustDialog.vue';
import { adminInventoryService } from '../application/adminInventoryService';
import { PRODUCT_IMAGE_PLACEHOLDER } from '../domain/catalog/adminCatalog';
import {
  MOVEMENT_TYPES, dayOf, movementReasonText, variantsCountText, movementTypeLabel, stockBarPercent, stockStatus, stockStatusLabel, timeOf, toMovementQuery,
} from '../domain/inventory/inventory';

const { tx, locale } = useAdminText();
const route = useRoute();
const productId = computed(() => route.params.id);

const product = ref(null);
const notFound = ref(false);
const loadError = ref(false);
const loading = ref(true);

const report = ref(null);
const historyLoading = ref(false);
const historyError = ref(false);
const filters = ref({ type: '', direction: '', from: '', to: '' });
const page = ref(1);
const rangeInvalid = computed(() => toMovementQuery(filters.value) === null);

const nameOf = (item) => item?.name_i18n?.[locale.value] || item?.name_i18n?.ar || item?.name_i18n?.en || item?.name || '';
const image = computed(() => (Array.isArray(product.value?.images) && product.value.images[0]) || PRODUCT_IMAGE_PLACEHOLDER);
// Variants: each one has its own id, stock, history and +/- buttons. A product without variants is shown as one row.
const variants = ref([]);
const selectedId = ref(route.query.variant ? String(route.query.variant) : null);
const hasMany = computed(() => variants.value.length > 1);
const selectedVariant = computed(() => variants.value.find((variant) => String(variant.id) === String(selectedId.value)) || null);
const variantName = (variant) => (hasMany.value ? (variant?.label || tx('المتغير الأساسي', 'Main variant')) : nameOf(product.value));
const stock = computed(() => (variants.value.length
  ? variants.value.reduce((sum, variant) => sum + Math.max(0, Number(variant.stock) || 0), 0)
  : Number(product.value?.stock) || 0));
const stockValue = computed(() => (variants.value.length
  ? variants.value.reduce((sum, variant) => sum + Math.max(0, Number(variant.stock) || 0) * Number(variant.final_price ?? variant.price ?? 0), 0)
  : stock.value * Number(product.value?.final_price ?? product.value?.price ?? 0)));
const status = computed(() => stockStatus(stock.value));
const signed = (n) => (n > 0 ? `+${n}` : String(n));

const loadProduct = async () => {
  loading.value = true;
  notFound.value = false;
  loadError.value = false;
  try {
    const [loaded, list] = await Promise.all([
      adminInventoryService.getProduct(productId.value),
      adminInventoryService.getVariants(productId.value).catch(() => []),
    ]);
    product.value = loaded;
    const own = { id: loaded.id, isMain: true, active: loaded.is_active !== false, label: '', price: loaded.final_price ?? loaded.price, final_price: loaded.final_price ?? loaded.price, stock: Number(loaded.stock) || 0 };
    variants.value = (list.length ? list : [own]).slice().sort((a, b) => Number(b.isMain) - Number(a.isMain) || Number(a.id) - Number(b.id));
    if (!variants.value.some((variant) => String(variant.id) === String(selectedId.value))) {
      selectedId.value = String((variants.value.find((variant) => variant.isMain) || variants.value[0]).id);
    }
  } catch (error) {
    if (error?.response?.status === 404) notFound.value = true;
    else loadError.value = true;
  } finally {
    loading.value = false;
  }
};

// Only the newest request fills the table: a slower, older one must not put back the history from before a change.
let historyRun = 0;
const loadHistory = async () => {
  const query = toMovementQuery({ ...filters.value, page: page.value });
  if (!query) return;
  const run = historyRun += 1;
  historyLoading.value = true;
  historyError.value = false;
  try {
    const loaded = await adminInventoryService.productMovements(selectedId.value || productId.value, query);
    if (run === historyRun) report.value = loaded;
  } catch (error) {
    if (run !== historyRun) return;
    if (error?.response?.status === 404) notFound.value = true;
    else historyError.value = true;
  } finally {
    if (run === historyRun) historyLoading.value = false;
  }
};

watch(filters, () => {
  if (page.value !== 1) page.value = 1;
  else loadHistory();
}, { deep: true });
watch(page, loadHistory);
watch(productId, async () => { page.value = 1; selectedId.value = null; await loadProduct(); loadHistory(); });
const selectVariant = (variant) => {
  if (String(variant.id) === String(selectedId.value)) return;
  selectedId.value = String(variant.id);
  report.value = null;
  if (page.value !== 1) page.value = 1;
  else loadHistory();
};

const adjustMode = ref('add');
const adjustTarget = ref(null);
const openAdjust = (variant, mode) => {
  adjustMode.value = mode;
  adjustTarget.value = {
    id: variant.id,
    name: hasMany.value ? `${nameOf(product.value)} — ${variantName(variant)}` : nameOf(product.value),
    stock: Number(variant.stock) || 0,
  };
};
const toastText = ref('');
let toastTimer;
const onAdjusted = ({ stock: next }) => {
  const variant = variants.value.find((item) => String(item.id) === String(adjustTarget.value.id));
  const diff = Math.abs(next - (Number(variant?.stock) || 0));
  if (variant) variant.stock = next;
  toastText.value = adjustMode.value === 'remove'
    ? tx(`تم خصم ${diff}. المتوفر الآن ${next}`, `Removed ${diff}. Now ${next} in stock`)
    : tx(`تمت إضافة ${diff}. المتوفر الآن ${next}`, `Added ${diff}. Now ${next} in stock`);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastText.value = ''; }, 4000);
  const adjustedId = adjustTarget.value.id;
  adjustTarget.value = null;
  if (String(adjustedId) !== String(selectedId.value)) { selectedId.value = String(adjustedId); report.value = null; }
  if (page.value !== 1) page.value = 1;
  else loadHistory();
};

onMounted(async () => { await loadProduct(); loadHistory(); });
</script>

<template>
  <div class="inventory-product" data-testid="inventory-product">
    <router-link :to="{ name: 'Inventory' }" class="back-link" data-testid="back-to-inventory">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>
      {{ tx('إدارة المخزون', 'Inventory') }}
    </router-link>

    <div v-if="loading" class="state-card"><span class="loader"></span>{{ tx('جاري التحميل...', 'Loading...') }}</div>
    <div v-else-if="notFound" class="state-card" data-testid="product-not-found">
      {{ tx('هذا المنتج غير موجود أو تم حذفه.', 'This product does not exist or was deleted.') }}
      <router-link :to="{ name: 'Inventory' }" class="link-btn">{{ tx('رجوع لإدارة المخزون', 'Back to inventory') }}</router-link>
    </div>
    <div v-else-if="loadError" class="state-card" data-testid="product-error">
      {{ tx('تعذّر تحميل المنتج.', 'Could not load the product.') }}
      <button type="button" class="link-btn" @click="loadProduct(); loadHistory();">{{ tx('إعادة المحاولة', 'Retry') }}</button>
    </div>

    <template v-else-if="product">
      <div class="product-header">
        <div class="product-id">
          <img :src="image" alt="" class="product-img" @error="$event.target.src = PRODUCT_IMAGE_PLACEHOLDER" />
          <div>
            <h1 class="product-title" data-testid="product-title">{{ nameOf(product) }}</h1>
            <p class="product-meta">#{{ product.id }} · {{ nameOf(product.category) || tx('غير محدد', 'Uncategorized') }} · <RiyalAmount :value="product.final_price ?? product.price" /></p>
          </div>
        </div>
      </div>

      <div class="stats-grid">
        <div class="stat-card" data-testid="detail-stock">
          <span class="stat-label">{{ hasMany ? tx(`الكمية الحالية (إجمالي ${variantsCountText(variants.length, 'ar')})`, `Current stock (total of ${variantsCountText(variants.length, 'en')})`) : tx('الكمية الحالية', 'Current stock') }}</span>
          <b class="stat-value" data-testid="detail-stock-value">{{ stock }}</b>
          <span class="stock-bar"><span :class="status" :style="{ width: stockBarPercent(stock) + '%' }"></span></span>
          <span class="status-pill" :class="status" data-testid="detail-status">{{ stockStatusLabel(status, locale) }}</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">{{ hasMany ? tx('إجمالي الوارد (المتغير المحدد)', 'Total in (selected variant)') : tx('إجمالي الوارد', 'Total in') }}</span>
          <b class="stat-value pos" dir="ltr" data-testid="detail-in">{{ report ? signed(report.overview.unitsIn) : '…' }}</b>
        </div>
        <div class="stat-card">
          <span class="stat-label">{{ hasMany ? tx('إجمالي الصادر (المتغير المحدد)', 'Total out (selected variant)') : tx('إجمالي الصادر', 'Total out') }}</span>
          <b class="stat-value neg" dir="ltr" data-testid="detail-out">{{ report ? (report.overview.unitsOut ? `-${report.overview.unitsOut}` : 0) : '…' }}</b>
        </div>
        <div class="stat-card">
          <span class="stat-label">{{ tx('قيمة المخزون الحالي', 'Current stock value') }}</span>
          <b class="stat-value"><RiyalAmount :value="Math.round(stockValue)" /></b>
        </div>
      </div>

      <div class="variants-card" data-testid="variants-card">
        <div class="history-head">
          <h2>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/></svg>
            {{ hasMany ? tx('المتغيرات', 'Variants') : tx('المخزون', 'Stock') }}
            <span v-if="hasMany" class="count">{{ variants.length }}</span>
          </h2>
          <span class="muted small hint-text" :dir="locale === 'en' ? 'ltr' : 'rtl'">{{ tx('اضغط زر «العرض» لسجل حركة المتغير، وزر «إضافة» أو «خصم» لتعديل مخزونه.', 'Press “View” for a variant’s history, and “Add” or “Remove” to change its stock.') }}</span>
        </div>
        <div class="table-scroll">
          <table class="data-table variants-table">
            <thead>
              <tr>
                <th>{{ hasMany ? tx('المتغير', 'Variant') : tx('المنتج', 'Product') }}</th>
                <th>{{ tx('الرقم', 'Number') }}</th>
                <th>{{ tx('السعر', 'Price') }}</th>
                <th class="center">{{ tx('المتوفر', 'In stock') }}</th>
                <th class="center">{{ tx('الحالة', 'Status') }}</th>
                <th class="center">{{ tx('الإجراءات', 'Actions') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="variant in variants" :key="variant.id" class="data-row variant-row" :class="{ selected: String(variant.id) === String(selectedId), dim: !variant.active }" data-testid="variant-row" :data-id="variant.id">
                <td>
                  <bdi class="variant-label">{{ variantName(variant) }}</bdi>
                  <span v-if="hasMany && variant.isMain" class="main-tag">{{ tx('الأساسي', 'Main') }}</span>
                </td>
                <td class="muted" dir="ltr">#{{ variant.id }}</td>
                <td><RiyalAmount :value="variant.price" /></td>
                <td class="center">
                  <b data-testid="variant-stock">{{ variant.stock }}</b>
                  <span class="stock-bar mini"><span :class="stockStatus(variant.stock)" :style="{ width: stockBarPercent(variant.stock) + '%' }"></span></span>
                </td>
                <td class="center"><span class="status-pill" :class="stockStatus(variant.stock)">{{ stockStatusLabel(stockStatus(variant.stock), locale) }}</span></td>
                <td class="center">
                  <div class="row-actions">
                    <button type="button" class="icon-action view" :class="{ on: String(variant.id) === String(selectedId) }" :title="tx('سجل الحركة', 'Movement history')" data-testid="variant-view" @click="selectVariant(variant)">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                    </button>
                    <button type="button" class="icon-action" :title="tx('إضافة مخزون', 'Add stock')" data-testid="variant-add" @click="openAdjust(variant, 'add')">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                    </button>
                    <button type="button" class="icon-action" :disabled="!(variant.stock > 0)" :title="variant.stock > 0 ? tx('خصم مخزون', 'Remove stock') : tx('لا يوجد مخزون للخصم', 'Nothing to remove')" data-testid="variant-remove" @click="openAdjust(variant, 'remove')">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="5" y1="12" x2="19" y2="12"/></svg>
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="history-card" data-testid="history-card">
        <div class="history-head">
          <h2>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><polyline points="3 3 3 8 8 8"/><polyline points="12 7 12 12 15 14"/></svg>
            {{ tx('سجل حركة المخزون', 'Stock movement history') }}<template v-if="hasMany && selectedVariant"> — <bdi>{{ variantName(selectedVariant) }}</bdi></template>
            <span v-if="report" class="count" data-testid="detail-count">{{ report.overview.transactions }}</span>
          </h2>
          <div class="history-filters">
            <select v-model="filters.type" data-testid="detail-type" :aria-label="tx('نوع الحركة', 'Type')">
              <option value="">{{ tx('كل الأنواع', 'All types') }}</option>
              <option v-for="type in MOVEMENT_TYPES" :key="type" :value="type">{{ movementTypeLabel(type, locale) }}</option>
            </select>
            <select v-model="filters.direction" data-testid="detail-direction" :aria-label="tx('الاتجاه', 'Direction')">
              <option value="">{{ tx('وارد وصادر', 'In and out') }}</option>
              <option value="in">{{ tx('وارد فقط', 'In only') }}</option>
              <option value="out">{{ tx('صادر فقط', 'Out only') }}</option>
            </select>
            <DateInput v-model="filters.from" :aria-label="tx('من', 'From')" data-testid="detail-from" />
            <DateInput v-model="filters.to" :aria-label="tx('إلى', 'To')" data-testid="detail-to" />
          </div>
        </div>
        <div v-if="rangeInvalid" class="range-error" role="alert" data-testid="detail-range-error">{{ tx('يجب أن يكون تاريخ البداية قبل تاريخ النهاية', 'The start date must be before the end date') }}</div>
        <div class="col-toolbar"><ColumnPicker table-key="inventory-product-movements" /></div>
        <div class="table-scroll">
          <table class="data-table" data-col-key="inventory-product-movements">
            <thead>
              <tr>
                <th>{{ tx('النوع', 'Type') }}</th>
                <th class="center">{{ tx('الكمية', 'Quantity') }}</th>
                <th class="center">{{ tx('قبل ← بعد', 'Before → after') }}</th>
                <th>{{ tx('السبب', 'Reason') }}</th>
                <th>{{ tx('المرجع', 'Reference') }}</th>
                <th>{{ tx('التاريخ', 'Date') }}</th>
                <th>{{ tx('بواسطة', 'By') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="historyLoading && !report" class="state-row"><td colspan="7"><span class="loader"></span>{{ tx('جاري التحميل...', 'Loading...') }}</td></tr>
              <tr v-else-if="historyError" class="state-row" data-testid="detail-history-error">
                <td colspan="7">{{ tx('تعذّر تحميل السجل.', 'Could not load the history.') }} <button type="button" class="link-btn" @click="loadHistory">{{ tx('إعادة المحاولة', 'Retry') }}</button></td>
              </tr>
              <tr v-else-if="report && !report.movements.length" class="state-row" data-testid="detail-empty"><td colspan="7">{{ tx('لا توجد حركات مطابقة', 'No matching movements') }}</td></tr>
              <template v-else-if="report">
                <tr v-for="move in report.movements" :key="move.id" class="data-row" :class="{ dim: historyLoading }" data-testid="detail-row" :data-type="move.type" :data-direction="move.direction">
                  <td><span class="type-chip" :class="move.direction">{{ move.direction === 'in' ? tx('وارد', 'In') : tx('صادر', 'Out') }} · {{ movementTypeLabel(move.type, locale) }}</span></td>
                  <td class="center"><b dir="ltr" :class="move.direction === 'in' ? 'pos' : 'neg'" data-testid="detail-row-qty">{{ signed(move.quantity) }}</b></td>
                  <td class="center muted" >{{ move.previousStock }} {{ locale === 'en' ? '→' : '←' }} {{ move.currentStock }}</td>
                  <td class="reason-cell">
                    <span data-testid="detail-row-reason">{{ movementReasonText(move.reason, locale) || '—' }}</span>
                    <small v-if="move.notes" data-testid="detail-row-notes">{{ move.notes }}</small>
                  </td>
                  <td>
                    <router-link v-if="move.reference?.type === 'Order'" :to="{ path: '/admin/orders', query: { search: move.reference.identifier } }" class="ref-link">{{ move.reference.identifier }}</router-link>
                    <span v-else class="muted">—</span>
                  </td>
                  <td class="muted nowrap"><span dir="ltr">{{ dayOf(move.occurredAt) }}</span> <small dir="ltr">{{ timeOf(move.occurredAt) }}</small></td>
                  <td class="muted">{{ move.user?.name || tx('النظام', 'System') }}</td>
                </tr>
              </template>
            </tbody>
          </table>
        </div>
        <div v-if="report && report.pagination.lastPage > 1" class="table-footer">
          <span class="muted">{{ tx(`${report.pagination.total} حركة`, `${report.pagination.total} movements`) }}</span>
          <div class="pager">
            <button type="button" :disabled="page <= 1 || historyLoading" :aria-label="tx('السابق', 'Previous')" @click="page -= 1"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><polyline :points="locale === 'en' ? '15 18 9 12 15 6' : '9 18 15 12 9 6'"/></svg></button>
            <span class="page-num" dir="ltr">{{ report.pagination.page }} / {{ report.pagination.lastPage }}</span>
            <button type="button" :disabled="page >= report.pagination.lastPage || historyLoading" :aria-label="tx('التالي', 'Next')" @click="page += 1"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><polyline :points="locale === 'en' ? '9 18 15 12 9 6' : '15 18 9 12 15 6'"/></svg></button>
          </div>
        </div>
      </div>
    </template>

    <StockAdjustDialog :product="adjustTarget" :mode="adjustMode" @close="adjustTarget = null" @done="onAdjusted" />
    <div class="alert-toast success" :class="{ show: toastText }" role="status" data-testid="toast">{{ toastText }}</div>
  </div>
</template>

<style scoped>
.inventory-product { display: flex; flex-direction: column; gap: 1.1rem; font-family: 'IBM Plex Sans Arabic', sans-serif; padding-bottom: 3rem; }
.back-link { display: inline-flex; align-items: center; gap: 0.3rem; color: #6b7280; text-decoration: none; font-size: 0.82rem; font-weight: 600; width: fit-content; }
.back-link:hover { color: #660033; }
[dir='ltr'] .back-link svg { transform: scaleX(-1); }
.state-card { background: #fff; border: 1px solid #e5e7eb; border-radius: 12px; padding: 2.5rem; text-align: center; color: #6b7280; display: flex; flex-direction: column; align-items: center; gap: 0.6rem; }
.link-btn { background: none; border: none; color: #660033; font-weight: 700; cursor: pointer; font-family: inherit; text-decoration: underline; }

.product-header { display: flex; align-items: center; justify-content: space-between; gap: 1rem; flex-wrap: wrap; }
.product-id { display: flex; align-items: center; gap: 0.9rem; min-width: 0; }
.product-img { width: 56px; height: 56px; border-radius: 10px; object-fit: cover; background: #f3f4f6; flex-shrink: 0; }
.product-title { margin: 0; font-size: 1.25rem; font-weight: 800; color: #111827; }
.product-meta { margin: 0.2rem 0 0; color: #6b7280; font-size: 0.8rem; display: flex; align-items: center; gap: 0.3rem; flex-wrap: wrap; }
.header-actions { display: flex; gap: 0.6rem; }
.btn { display: inline-flex; align-items: center; gap: 0.4rem; padding: 0.55rem 1rem; border-radius: 8px; background: #fff; font-family: inherit; font-weight: 700; font-size: 0.82rem; cursor: pointer; }
/* Add and remove stock look the same: one border and one brand colour. */
.btn.add, .btn.remove { border: 1px solid #d1d5db; color: #660033; }
.btn.add:hover:not(:disabled), .btn.remove:hover:not(:disabled) { background: #f9fafb; }
.btn:disabled { opacity: 0.45; cursor: not-allowed; }

.stats-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1rem; }
.stat-card { display: flex; flex-direction: column; gap: 0.45rem; background: #fff; border: 1px solid #e5e7eb; border-radius: 12px; padding: 1rem 1.2rem; box-shadow: 0 1px 3px rgba(0,0,0,0.04); }
.stat-label { font-size: 0.76rem; color: #4b5563; }
.stat-value { font-size: 1.6rem; font-weight: 800; color: #111827; line-height: 1.2; }
.stock-bar { width: 100%; height: 6px; border-radius: 999px; background: #e5e7eb; overflow: hidden; display: block; }
.stock-bar span { display: block; height: 100%; border-radius: 999px; }
.stock-bar .in { background: #22c55e; }
.stock-bar .low { background: #f59e0b; }
.stock-bar .out { background: #ef4444; }
.status-pill { align-self: flex-start; padding: 0.15rem 0.7rem; border-radius: 999px; font-size: 0.72rem; font-weight: 700; }
.status-pill.in { background: #dcfce7; color: #15803d; }
.status-pill.low { background: #ffedd5; color: #c2410c; }
.status-pill.out { background: #fee2e2; color: #b91c1c; }
.pos { color: #15803d; }
.neg { color: #b91c1c; }

.variants-card { background: #fff; border: 1px solid #e5e7eb; border-radius: 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.04); overflow: hidden; }
.variants-card .small { font-size: 0.75rem; }
.hint-text { text-align: start; unicode-bidi: isolate; }
.variant-row.selected td { background: #fbf3f7; }
.variant-row.selected td:first-child { box-shadow: inset -3px 0 0 #660033; }
[dir='ltr'] .variant-row.selected td:first-child { box-shadow: inset 3px 0 0 #660033; }
.variant-label { font-weight: 600; }
.main-tag { margin-inline-start: 0.45rem; font-size: 0.68rem; font-weight: 800; color: #660033; background: rgba(102, 0, 51, 0.1); border-radius: 999px; padding: 0.1rem 0.5rem; }
.stock-bar.mini { display: block; width: 64px; margin: 0.3rem auto 0; }
.row-actions { display: inline-flex; gap: 0.3rem; }
.icon-action { width: 32px; height: 32px; display: inline-flex; align-items: center; justify-content: center; border: 1px solid #d1d5db; border-radius: 8px; background: #fff; color: #660033; cursor: pointer; }
.icon-action:hover:not(:disabled) { background: #f9fafb; border-color: #660033; }
.icon-action:disabled { opacity: 0.4; cursor: not-allowed; }
.icon-action.view.on { background: #660033; border-color: #660033; color: #fff; }
.history-card { background: #fff; border: 1px solid #e5e7eb; border-radius: 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.04); overflow: hidden; }
.history-head { display: flex; align-items: center; justify-content: space-between; gap: 0.8rem; flex-wrap: wrap; padding: 0.9rem 1.1rem; border-bottom: 1px solid #e5e7eb; background: #fafafa; }
.history-head h2 { margin: 0; font-size: 0.95rem; font-weight: 800; color: #111827; display: flex; align-items: center; gap: 0.45rem; }
.count { background: #f6e9ef; color: #660033; border-radius: 999px; padding: 0 0.55rem; font-size: 0.74rem; }
.history-filters { display: flex; gap: 0.5rem; flex-wrap: wrap; }
.history-filters select, .history-filters input, .history-filters .date-input { box-sizing: border-box; height: 38px; padding: 0 0.6rem; border: 1px solid #d1d5db; border-radius: 6px; font-family: inherit; font-size: 0.8rem; background: #fff; }
.range-error { margin: 0.8rem 1.1rem 0; background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; border-radius: 8px; padding: 0.55rem 0.9rem; font-size: 0.8rem; font-weight: 600; }
.table-scroll { overflow-x: auto; }
.data-table { width: 100%; border-collapse: collapse; }
.data-table th, .data-table td { padding: 0.8rem 0.9rem; border-bottom: 1px solid #f0f0f0; text-align: start; vertical-align: middle; }
.data-table th { font-size: 0.76rem; font-weight: 700; color: #374151; white-space: nowrap; }
.data-table td { font-size: 0.83rem; color: #1f2937; }
.data-table th.center, .data-table td.center { text-align: center; }
.data-row.dim { opacity: 0.55; }
.state-row td { text-align: center; color: #6b7280; padding: 2.2rem; }
.muted { color: #6b7280; }
.nowrap { white-space: nowrap; }
.nowrap small { color: #9ca3af; }
.type-chip { display: inline-block; padding: 0.2rem 0.65rem; border-radius: 999px; font-size: 0.72rem; font-weight: 700; white-space: nowrap; }
.type-chip.in { background: #dcfce7; color: #15803d; }
.type-chip.out { background: #fee2e2; color: #b91c1c; }
.reason-cell span { display: block; }
.reason-cell small { display: block; color: #6b7280; margin-top: 0.15rem; }
.ref-link { color: #660033; font-weight: 700; text-decoration: none; direction: ltr; }
.ref-link:hover { text-decoration: underline; }
.table-footer { display: flex; align-items: center; justify-content: space-between; padding: 0.75rem 1rem; font-size: 0.8rem; }
.pager { display: inline-flex; align-items: center; gap: 0.4rem; }
.pager button { width: 32px; height: 32px; border-radius: 6px; border: 1px solid #e5e7eb; background: #fff; cursor: pointer; font-size: 1.1rem; }
.pager button:disabled { opacity: 0.4; cursor: not-allowed; }
.page-num { min-width: 48px; text-align: center; font-weight: 700; color: #660033; }
.loader { display: inline-block; width: 14px; height: 14px; border: 2px solid #e5e7eb; border-top-color: #660033; border-radius: 50%; animation: spin 0.7s linear infinite; vertical-align: middle; margin-inline-end: 0.5rem; }
@keyframes spin { to { transform: rotate(360deg); } }
@media (max-width: 1100px) { .stats-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 600px) {
  .stats-grid { grid-template-columns: 1fr; }
  .header-actions { width: 100%; }
  .header-actions .btn { flex: 1; justify-content: center; }
  .history-filters { width: 100%; }
  .history-filters select, .history-filters input, .history-filters .date-input { flex: 1; min-width: 0; }
}
/* A large amount shrinks with its card, and the currency drops under it before anything is cut off. */
.stat-card { container-type: inline-size; min-width: 0; }
.stat-value { font-size: clamp(1.05rem, 8.5cqi, 1.45rem); }
.stat-value :deep(.amount-with-currency) { flex-wrap: wrap; row-gap: 0; }
</style>
