<template>
  <div class="brands-page" data-testid="brands-page">
    <!-- The list; the add / edit form below replaces it as a page of its own (/admin/brands/new, /admin/brands/:id/edit) -->
    <div v-show="!showFormModal" class="list-view" style="display: contents">
    <!-- Header -->
    <div class="page-header">
      <div class="header-titles">
        <h2 class="page-title">{{ tx('العلامات التجارية', 'Brands') }}</h2>
        <p class="page-subtitle">{{ tx('إدارة الماركات وربطها بالمنتجات', 'Manage brands and link them to products') }}</p>
      </div>
      <button class="add-btn" data-testid="brand-add" @click="openAddModal">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <line x1="12" y1="5" x2="12" y2="19"/>
          <line x1="5" y1="12" x2="19" y2="12"/>
        </svg>
        {{ tx('إضافة علامة تجارية', 'Add Brand') }}
      </button>
    </div>

    <!-- Stats Cards -->
    <div class="stats-cards">
      <div class="stat-card">
        <div class="stat-icon-wrapper total-icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
            <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/>
          </svg>
        </div>
        <div class="stat-info">
          <span class="stat-label">{{ tx('إجمالي العلامات التجارية', 'Total Brands') }}</span>
          <span class="stat-value" data-testid="brands-total">{{ stats.total }}</span>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon-wrapper active-icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
            <polyline points="22 4 12 14.01 9 11.01"/>
          </svg>
        </div>
        <div class="stat-info">
          <span class="stat-label">{{ tx('العلامات النشطة', 'Active Brands') }}</span>
          <span class="stat-value" data-testid="brands-active">{{ stats.active }}</span>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon-wrapper active-icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
        </div>
        <div class="stat-info">
          <span class="stat-label">{{ tx('علامات مميزة', 'Featured Brands') }}</span>
          <span class="stat-value" data-testid="brands-featured">{{ stats.featured }}</span>
        </div>
      </div>
    </div>

    <!-- Filters Row -->
    <div class="filters-row">
      <ColumnPicker table-key="brands" class="toolbar-columns" />
      <div class="search-box">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="search-icon">
          <circle cx="11" cy="11" r="8"/>
          <line x1="21" y1="21" x2="16.65" y2="16.65"/>
        </svg>
        <input type="text" v-model="searchQuery" :placeholder="tx('البحث عن اسم العلامة...', 'Search brand name...')" class="search-input" data-testid="brand-search" />
      </div>
      <div class="filter-select">
        <select v-model="statusFilter" class="form-select" data-testid="brand-status-filter">
          <option value="">{{ tx('جميع الحالات', 'All Statuses') }}</option>
          <option value="1">{{ tx('نشط', 'Active') }}</option>
          <option value="0">{{ tx('غير نشط', 'Inactive') }}</option>
        </select>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="select-icon">
          <polyline points="6 9 12 15 18 9"/>
        </svg>
      </div>
      <div class="filter-select">
        <select v-model="featuredFilter" class="form-select" data-testid="brand-featured-filter">
          <option value="">{{ tx('مميزة وغير مميزة', 'Featured or not') }}</option>
          <option value="1">{{ tx('مميزة فقط', 'Featured only') }}</option>
          <option value="0">{{ tx('غير مميزة', 'Not featured') }}</option>
        </select>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="select-icon">
          <polyline points="6 9 12 15 18 9"/>
        </svg>
      </div>
    </div>

    <!-- Table -->
    <div class="table-container">
      <table class="data-table" data-col-key="brands" :data-bulk-table="bulk.tableId">
        <thead>
          <tr>
            <th class="bulk-col"><input type="checkbox" class="bulk-check" :checked="bulk.allSelected" :indeterminate="bulk.someSelected" :aria-label="tx('تحديد الكل', 'Select all')" data-testid="bulk-all" @change="bulk.toggleAll()" /></th>
            <th class="col-drag" :title="tx('الترتيب', 'Order')"></th>
            <th class="col-logo">{{ tx('الشعار', 'Logo') }}</th>
            <th class="col-name">{{ tx('اسم العلامة التجارية', 'Brand Name') }}</th>
            <th class="col-products">{{ tx('المنتجات', 'Products') }}</th>
            <th class="col-featured">{{ tx('مميزة', 'Featured') }}</th>
            <th class="col-status">{{ tx('الحالة', 'Status') }}</th>
            <th class="col-actions">{{ tx('الإجراءات', 'Actions') }}</th>
          </tr>
        </thead>
        <tbody>
          <template v-if="loading && !brands.length">
            <tr v-for="n in 5" :key="n" class="brand-skeleton" data-testid="brands-skeleton" aria-hidden="true"><td v-for="c in 8" :key="c"><span /></td></tr>
          </template>
          <tr v-else-if="loadFailed" class="state-row" data-testid="brands-error">
            <td colspan="8">{{ tx('تعذر تحميل العلامات التجارية', 'Could not load the brands') }} <button type="button" class="link-btn" @click="fetchBrands">{{ tx('إعادة المحاولة', 'Retry') }}</button></td>
          </tr>
          <tr v-else-if="!brands.length" class="state-row empty-row" data-testid="brands-empty">
            <td colspan="8"><div class="empty-center">{{ tx('لا توجد علامات تجارية', 'No brands') }}</div></td>
          </tr>
          <tr v-else-if="filteredBrands.length === 0" class="state-row empty-row" data-testid="brands-no-match">
            <td colspan="8"><div class="empty-center">{{ tx('لا توجد علامات تجارية مطابقة للبحث', 'No brands match your search') }}</div></td>
          </tr>
          <template v-else>
            <tr v-for="brand in filteredBrands" :key="brand.id" class="data-row" data-testid="brand-row" :class="{ 'is-selected': bulk.isSelected(brand.id) }" :data-bulk-id="brand.id" v-bind="drag.rowBindings(brand)">
              <td class="bulk-col"><input type="checkbox" class="bulk-check" :checked="bulk.isSelected(brand.id)" :aria-label="tx('تحديد', 'Select')" @click="bulk.toggle(brand.id, $event)" /></td>
              <td class="col-drag"><DragHandle :enabled="drag.enabled.value" v-bind="drag.handleBindings(brand)" /></td>
              <td class="col-logo">
                <div class="brand-logo-cell">
                  <div class="brand-image">
                    <SafeImage :src="brand.logo" :alt="label(brand)" />
                  </div>
                </div>
              </td>
              <td class="col-name">
                <span class="brand-name-text">{{ brand.name_i18n.ar || brand.name }}</span>
                <span v-if="brand.name_i18n.en && brand.name_i18n.en !== brand.name_i18n.ar" class="brand-name-sub" dir="ltr">{{ brand.name_i18n.en }}</span>
              </td>
              <td class="col-products"><span class="count-pill" data-testid="brand-products-count">{{ productCountOf(brand) }}</span></td>
              <td class="col-featured">
                <span v-if="brand.is_featured" class="featured-badge">{{ tx('مميزة', 'Featured') }}</span>
                <span v-else class="not-featured">—</span>
              </td>
              <td class="col-status">
                <span class="status-badge" :class="brand.is_active ? 'active' : 'inactive'">
                  {{ brand.is_active ? tx('نشط', 'Active') : tx('غير نشط', 'Inactive') }}
                </span>
              </td>
              <td class="col-actions">
                <div class="actions-group">
                  <button class="action-btn toggle-btn" data-testid="brand-toggle" :disabled="busyId === brand.id" @click="toggleStatus(brand)" :title="brand.is_active ? tx('تعطيل', 'Deactivate') : tx('تفعيل', 'Activate')">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M18.36 6.64a9 9 0 1 1-12.73 0"/><line x1="12" y1="2" x2="12" y2="12"/></svg>
                  </button>
                  <button class="action-btn delete-btn" data-testid="brand-delete" @click="confirmDelete(brand)" :title="tx('حذف', 'Delete')">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                      <path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/>
                    </svg>
                  </button>
                  <button class="action-btn edit-btn" data-testid="brand-edit" @click="openEditModal(brand)" :title="tx('تعديل', 'Edit')">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                    </svg>
                  </button>
                </div>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>
    <BulkActionBar :bulk="bulk" :actions="bulkActions" file-name="brands" />
    </div><!-- /list-view -->

    <!-- Add / edit brand page -->
    <EditorPage
      v-if="showFormModal"
      testid="brand-editor"
      :back-label="tx('العلامات التجارية', 'Brands')"
      :title="isEdit ? tx('تعديل علامة تجارية', 'Edit Brand') : tx('إضافة علامة تجارية جديدة', 'Add New Brand')"
      :subtitle="tx('أدخل معلومات العلامة التجارية واربطها بمنتجاتها', 'Enter the brand details and link its products')"
      @back="closeModal"
    >

        <form @submit.prevent="submitForm" class="brand-form" novalidate>
          <!-- Logo Upload -->
          <div class="form-group" style="text-align: center;">
            <label class="form-label">{{ tx('الشعار', 'Logo') }}</label>
            <div class="image-upload-box" @click="triggerFileInput" @dragover.prevent @drop.prevent="handleDrop">
              <input type="file" ref="fileInput" @change="handleFileChange" accept="image/jpeg,image/png,image/webp,image/svg+xml" class="hidden-input" data-testid="brand-logo-input" />
              <ImageCropModal v-bind="cropModal" @close="closeCrop" @cropped="finishCrop" />
              <div v-if="imagePreview" class="preview-area">
                <img :src="imagePreview" class="preview-img" />
                <div style="margin-top: 0.625rem;" @click.stop><ImageCropButton @crop="recropCurrentImage" /></div>
              </div>
              <div v-else class="upload-placeholder">
                <div class="upload-icon">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>
                  </svg>
                </div>
                <p>{{ tx('إسحب وأفلت الشعار هنا', 'Drag and drop the logo here') }}</p>
                <span>{{ tx('أو انقر للاختيار من جهازك (JPG, PNG, WEBP, SVG حتى 5MB)', 'or click to choose (JPG, PNG, WEBP, SVG up to 5MB)') }}</span>
              </div>
            </div>
            <label v-if="isEdit && imagePreview && !form.logo" class="check-row remove-logo-row" @click.stop>
              <input type="checkbox" v-model="form.remove_logo" data-testid="brand-remove-logo" /> {{ tx('حذف الشعار الحالي', 'Remove the current logo') }}
            </label>
            <span v-if="errors.logo" class="field-error" data-testid="brand-error-logo">{{ errors.logo === 'size' ? tx('حجم الشعار أكبر من 5MB', 'The logo is larger than 5MB') : tx('نوع الملف غير مدعوم', 'File type is not supported') }}</span>
          </div>

          <!-- Name -->
          <BilingualField class="form-group" required="ar" :ar="form.name_ar" :en="form.name_en" testid="brand-name">
            <template #label="{ lang }">
              <label class="form-label" :for="`brand-name-${lang}`">{{ tx('الاسم', 'Name') }} <span v-if="lang === 'ar'" class="req">*</span></label>
            </template>
            <template #default="{ lang }">
              <input v-show="lang === 'ar'" id="brand-name-ar" type="text" v-model="form.name_ar" class="form-control" dir="rtl" maxlength="255" placeholder="اسم العلامة التجارية بالعربي" data-testid="brand-name-ar" />
              <input v-show="lang === 'en'" id="brand-name-en" type="text" v-model="form.name_en" class="form-control" dir="ltr" maxlength="255" placeholder="Brand name in English" data-testid="brand-name-en" />
            </template>
          </BilingualField>
          <span v-if="errors.name_ar" class="field-error" data-testid="brand-error-name">{{ tx('الاسم بالعربي مطلوب', 'The Arabic name is required') }}</span>

          <!-- Description -->
          <BilingualField class="form-group" :ar="form.description_ar" :en="form.description_en" testid="brand-description">
            <template #label="{ lang }">
              <label class="form-label" :for="`brand-description-${lang}`">{{ tx('الوصف (اختياري)', 'Description (optional)') }}</label>
            </template>
            <template #default="{ lang }">
              <textarea v-show="lang === 'ar'" id="brand-description-ar" v-model="form.description_ar" class="form-control" dir="rtl" rows="3" maxlength="2000" data-testid="brand-description-ar"></textarea>
              <textarea v-show="lang === 'en'" id="brand-description-en" v-model="form.description_en" class="form-control" dir="ltr" rows="3" maxlength="2000" data-testid="brand-description-en"></textarea>
            </template>
          </BilingualField>

          <!-- Slugs -->
          <BilingualField class="form-group" :ar="form.slug_ar" :en="form.slug_en" testid="brand-slug">
            <template #label="{ lang }">
              <label class="form-label" :for="`brand-slug-${lang}`">{{ tx('الرابط المختصر (اختياري)', 'Slug (optional)') }}</label>
            </template>
            <template #default="{ lang }">
              <input v-show="lang === 'ar'" id="brand-slug-ar" type="text" v-model="form.slug_ar" class="form-control" dir="rtl" maxlength="255" placeholder="الرابط بالعربي" data-testid="brand-slug-ar" />
              <input v-show="lang === 'en'" id="brand-slug-en" type="text" v-model="form.slug_en" class="form-control" dir="ltr" maxlength="255" placeholder="english-slug" data-testid="brand-slug-en" />
            </template>
          </BilingualField>
          <span class="form-hint">{{ tx('يُنشأ الرابط تلقائيًا عند تركه فارغًا.', 'The slug is generated automatically when left empty.') }}</span>

          <!-- Status + featured -->
          <div class="form-group">
            <label class="form-label">{{ tx('الحالة', 'Status') }}</label>
            <div class="select-wrapper">
              <select v-model="form.is_active" class="form-control" data-testid="brand-active">
                <option :value="true">{{ tx('نشط', 'Active') }}</option>
                <option :value="false">{{ tx('غير نشط', 'Inactive') }}</option>
              </select>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="select-icon"><polyline points="6 9 12 15 18 9"/></svg>
            </div>
          </div>
          <div class="form-group">
            <label class="check-row"><input type="checkbox" v-model="form.is_featured" data-testid="brand-featured" /> {{ tx('علامة مميزة (تظهر في الصفحة الرئيسية للمتجر)', 'Featured brand (shown on the store home page)') }}</label>
          </div>

          <!-- Products -->
          <div class="form-group">
            <label class="form-label">{{ tx('المنتجات المرتبطة', 'Linked products') }}</label>
            <div class="picker-box" data-testid="brand-products-picker">
              <div class="picker-tools">
                <input type="search" v-model="productSearch" class="picker-search" :placeholder="tx('ابحث عن منتج...', 'Search products...')" data-testid="brand-product-search" />
                <button type="button" class="btn-secondary" style="width:auto;padding:0.4rem 0.8rem" :disabled="!visiblePickerProducts.length" data-testid="brand-products-all" @click="selectAllShown">{{ tx('تحديد الظاهر', 'Select shown') }}</button>
                <button type="button" class="btn-secondary" style="width:auto;padding:0.4rem 0.8rem" :disabled="!form.product_ids.length" data-testid="brand-products-none" @click="form.product_ids = []">{{ tx('إلغاء الكل', 'Clear') }}</button>
                <span class="picker-count" data-testid="brand-products-selected">{{ form.product_ids.length }} {{ tx('محدد', 'selected') }}</span>
              </div>
              <div class="picker-list">
                <div v-if="productsLoading" class="picker-empty">{{ tx('جاري تحميل المنتجات...', 'Loading products...') }}</div>
                <div v-else-if="productsFailed" class="picker-empty">{{ tx('تعذر تحميل المنتجات', 'Could not load products') }} <button type="button" class="link-btn" @click="loadProducts">{{ tx('إعادة المحاولة', 'Retry') }}</button></div>
                <div v-else-if="!visiblePickerProducts.length" class="picker-empty">{{ tx('لا توجد منتجات مطابقة', 'No matching products') }}</div>
                <label v-for="product in visiblePickerProducts" :key="product.id" class="picker-item" data-testid="brand-product-item">
                  <input type="checkbox" :value="Number(product.id)" v-model="form.product_ids" />
                  <span>{{ product.name_i18n?.ar || product.name }}</span>
                  <small v-if="otherBrandOf(product)">{{ tx('مرتبط بـ', 'Linked to') }} {{ otherBrandOf(product) }}</small>
                </label>
              </div>
            </div>
            <span class="form-hint">{{ tx('المنتج المرتبط بعلامة أخرى سينتقل إلى هذه العلامة عند الحفظ.', 'A product linked to another brand moves to this one when you save.') }}</span>
          </div>

          <div class="form-actions">
            <button type="button" class="btn-cancel" @click="closeModal" :disabled="isSubmitting">{{ tx('إلغاء', 'Cancel') }}</button>
            <button type="submit" class="btn-submit" data-testid="brand-save" :disabled="isSubmitting">
              {{ isSubmitting ? tx('جاري الحفظ...', 'Saving...') : (isEdit ? tx('حفظ التعديلات', 'Save Changes') : tx('إضافة العلامة', 'Add Brand')) }}
            </button>
          </div>
        </form>
    </EditorPage>

    <!-- Alert Toast -->
    <div class="alert-toast" data-testid="brand-toast" :class="[alertType, { show: showAlert }]">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="alert-icon">
        <path v-if="alertType === 'success'" d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline v-if="alertType === 'success'" points="22 4 12 14.01 9 11.01"/>
        <circle v-if="alertType === 'error'" cx="12" cy="12" r="10"/><line v-if="alertType === 'error'" x1="12" y1="8" x2="12" y2="12"/><line v-if="alertType === 'error'" x1="12" y1="16" x2="12.01" y2="16"/>
      </svg>
      {{ alertMessage }}
    </div>
  </div>
</template>

<script setup>
import ColumnPicker from '../components/ColumnPicker.vue';
import BulkActionBar from '../components/BulkActionBar.vue';
import { useBulkSelection } from '../composables/useBulkSelection';
import { localizeMessage } from '../utils/uiMessages';
import { apiErrorMessage } from '../utils/apiMessage';
import { useDialog } from '../composables/useDialog';
import { ref, computed, onMounted, watch } from 'vue';
import { adminCatalogService } from '../application/adminCatalogService';
import { useAdminText } from '../composables/useAdminText';
import { safeObjectUrl, resolveAssetUrl } from '../utils/adminSecurity';
import SafeImage from '../components/SafeImage.vue';
import ImageCropModal from '../components/ImageCropModal.vue';
import ImageCropButton from '../components/ImageCropButton.vue';
import { useImageCrop } from '../composables/useImageCrop';
import BilingualField from '../components/BilingualField.vue';
import { provideBilingualForm } from '../composables/useBilingualForm';
import EditorPage from '../components/EditorPage.vue';
import { useEditorRoute } from '../composables/useEditorRoute';
import { applyPositions, idSet, newFirst, orderPersisted, positionChanges } from '../domain/reorder';
import { reorderFailureMessage } from '../utils/reorderMessages';
import { useDragReorder } from '../composables/useDragReorder';
import DragHandle from '../components/DragHandle.vue';
import { isTestProduct } from '../utils/catalogVisibility';
import {
  brandFormFrom, brandLabel, brandStats, emptyBrandForm, filterBrands, productBrandId, toBrandPayload, validateBrandForm,
} from '../domain/brands/brands';

const appDialog = useDialog();
const { tx, locale } = useAdminText();
const { cropModal, closeCrop, finishCrop, prepareImage, recropImage } = useImageCrop();
const label = (brand) => brandLabel(brand, locale.value === 'en' ? 'en' : 'ar');

// State
const brands = ref([]);
const loading = ref(false);
const loadFailed = ref(false);
const searchQuery = ref('');
const statusFilter = ref('');
const featuredFilter = ref('');
const busyId = ref(null);
const allProducts = ref([]);
const productsLoading = ref(false);
const productsFailed = ref(false);
const productSearch = ref('');
let originalProductIds = [];

// Each Arabic / English field has its own language switch (BilingualField); this resets or reveals them all.
const bilingual = provideBilingualForm();

const stats = computed(() => brandStats(brands.value));
const filteredBrands = computed(() => filterBrands(brands.value, { search: searchQuery.value, status: statusFilter.value, featured: featuredFilter.value }));

// The brand each product is linked to now, so the picker can warn that saving moves it.
const brandNameById = computed(() => Object.fromEntries(brands.value.map((brand) => [String(brand.id), label(brand)])));
const otherBrandOf = (product) => {
  const id = productBrandId(product);
  return id && id !== String(editingId.value) ? (brandNameById.value[id] || `#${id}`) : '';
};
const productCountOf = (brand) => {
  const counted = allProducts.value.length ? allProducts.value.filter((product) => productBrandId(product) === String(brand.id)).length : 0;
  return Math.max(Number(brand.products_count) || 0, counted);
};

const visiblePickerProducts = computed(() => {
  const query = productSearch.value.trim().toLowerCase();
  return allProducts.value.filter((product) => {
    if (!query) return true;
    return [product.name_i18n?.ar, product.name_i18n?.en, product.name].filter(Boolean).join(' ').toLowerCase().includes(query);
  });
});
const selectAllShown = () => {
  const ids = new Set(form.value.product_ids);
  visiblePickerProducts.value.forEach((product) => ids.add(Number(product.id)));
  form.value.product_ids = [...ids];
};

// Bulk actions on the ticked rows: each brand is switched with the toggle endpoint only when its state differs.
const bulk = useBulkSelection(() => filteredBrands.value);
const bulkActions = computed(() => [
  { key: 'activate', label: tx('تفعيل', 'Activate'), icon: 'check', applies: (b) => !b.is_active,
    each: (b) => adminCatalogService.toggleBrandStatus(b.id),
    done: fetchBrands, success: (n) => tx(`تم تفعيل ${n} علامة`, `${n} brands activated`) },
  { key: 'deactivate', label: tx('تعطيل', 'Deactivate'), icon: 'ban', applies: (b) => b.is_active,
    each: (b) => adminCatalogService.toggleBrandStatus(b.id),
    done: fetchBrands, success: (n) => tx(`تم تعطيل ${n} علامة`, `${n} brands deactivated`) },
  { key: 'delete', label: tx('حذف', 'Delete'), icon: 'trash', tone: 'danger',
    confirm: (rows) => tx(`سيتم حذف ${rows.length} علامة تجارية. الحذف نهائي ولا يمكن التراجع عنه.`, `Delete ${rows.length} brands? This cannot be undone.`),
    each: (b) => adminCatalogService.deleteBrand(b.id), done: fetchBrands, success: (n) => tx(`تم حذف ${n} علامة`, `${n} brands deleted`) },
]);

// Form
const showFormModal = ref(false);
const isEdit = ref(false);
const editingId = ref(null);
const fileInput = ref(null);
const isSubmitting = ref(false);
const form = ref(emptyBrandForm());
const errors = ref({});
// Once a field has been flagged, its message goes away as soon as the value is fixed.
watch(form, () => {
  const flagged = Object.keys(errors.value).filter((key) => errors.value[key]);
  if (!flagged.length) return;
  const now = validateBrandForm(form.value);
  errors.value = Object.fromEntries(flagged.filter((key) => now[key]).map((key) => [key, now[key]]));
}, { deep: true });
const imagePreview = ref(null);

// Alerts
const showAlert = ref(false);
const alertMessage = ref('');
const alertType = ref('success');
let alertTimer = null;
const triggerAlert = (msg, type = 'success') => {
  alertMessage.value = localizeMessage(msg);
  alertType.value = type;
  showAlert.value = true;
  clearTimeout(alertTimer);
  alertTimer = setTimeout(() => { showAlert.value = false; }, 3000);
};

// QA V4 2026-12-18 (item 05): logos were built as /storage/… (403 on stage), leaving 6 of 12 boxes empty. The shared
// resolver uses /public/storage/… like the rest of the dashboard and the store; SafeImage shows an icon if one still fails.
const getImageUrl = (path) => resolveAssetUrl(path || '');

// Fetch
const fetchBrands = async ({ silent = false, strict = false } = {}) => {
  if (!silent) loading.value = true;
  loadFailed.value = false;
  try {
    brands.value = await adminCatalogService.listBrands();
  } catch (error) {
    // A silent refresh (after a reorder) keeps the table as it is; only the reorder itself reports the problem.
    if (strict) throw error;
    if (silent) return;
    brands.value = [];
    loadFailed.value = true;
    triggerAlert('فشل جلب العلامات التجارية', 'error');
  } finally {
    loading.value = false;
  }
};

// The brand as it is, with its new position (the logo and the linked products are left alone).
const saveBrandPosition = (brand, position) => {
  const values = { ...brandFormFrom(brand), sort_order: position };
  return adminCatalogService.updateBrand(brand.id, toBrandPayload(values, { isEdit: true, originalProductIds: values.product_ids }));
};
const sorted = computed(() => filterBrands(brands.value));
// Drag and drop: the new order shows at once and is saved as positions 1..N (sort_order). If the server does not take
// it, every row goes back to where it was and a message says why. `quiet` is the same without messages.
const reorderBrands = async (list, { quiet = false } = {}) => {
  const changes = positionChanges(list);
  if (!changes.length) return;
  const rollback = applyPositions(changes);
  try {
    for (const { item, position } of changes) await saveBrandPosition(item, position);
    await fetchBrands({ silent: true, strict: true });
    if (!orderPersisted(list, brands.value)) throw Object.assign(new Error('ORDER_NOT_PERSISTED'), { code: 'ORDER_NOT_PERSISTED' });
    if (!quiet) triggerAlert('تم تحديث ترتيب العلامات التجارية');
  } catch (error) {
    rollback();
    if (!quiet) triggerAlert(reorderFailureMessage(error), 'error');
    await fetchBrands({ silent: true });
  }
};

// A new item comes first in the list.
const placeNewFirst = async (known) => {
  await fetchBrands({ silent: true });
  await reorderBrands(newFirst(sorted.value, known), { quiet: true });
};

const drag = useDragReorder({
  canDrag: computed(() => !searchQuery.value.trim() && !statusFilter.value && !featuredFilter.value && brands.value.length > 1),
  siblings: () => sorted.value,
  onReorder: (list) => reorderBrands(list),
});

// Products for the picker and for the "linked products" counts. Loaded once, again after a save.
const loadProducts = async () => {
  productsLoading.value = true;
  productsFailed.value = false;
  try {
    const list = await adminCatalogService.listAllProducts({ include_inactive: 1, show_all: 1 });
    allProducts.value = list.filter((product) => !isTestProduct(product));
  } catch {
    productsFailed.value = true;
  } finally {
    productsLoading.value = false;
  }
};

onMounted(() => {
  fetchBrands();
  loadProducts();
});

// Actions
const resetEditor = () => {
  errors.value = {};
  productSearch.value = '';
  if (fileInput.value) fileInput.value.value = '';
  bilingual.reset();
};

const openAddModal = () => {
  isEdit.value = false;
  editingId.value = null;
  originalProductIds = [];
  form.value = emptyBrandForm();
  imagePreview.value = null;
  resetEditor();
  showFormModal.value = true;
};

const openEditModal = (brand) => {
  isEdit.value = true;
  editingId.value = brand.id;
  form.value = brandFormFrom(brand);
  // The list may not carry product ids; the products themselves say which ones are linked.
  if (!form.value.product_ids.length && allProducts.value.length) {
    form.value.product_ids = allProducts.value.filter((product) => productBrandId(product) === String(brand.id)).map((product) => Number(product.id));
  }
  originalProductIds = [...form.value.product_ids];
  imagePreview.value = brand.logo ? getImageUrl(brand.logo) : null;
  resetEditor();
  showFormModal.value = true;
};

const closeModal = () => {
  showFormModal.value = false;
  imagePreview.value = null;
  resetEditor();
};

// The form has its own address: /admin/brands/new and /admin/brands/:id/edit.
useEditorRoute({
  base: '/admin/brands',
  isOpen: showFormModal,
  editId: () => (isEdit.value ? editingId.value : ''),
  openAdd: openAddModal,
  openEdit: openEditModal,
  close: closeModal,
  findItem: async (id) => {
    if (!brands.value.length) await fetchBrands();
    return brands.value.find((brand) => String(brand.id) === id) || null;
  },
  notFound: () => triggerAlert(tx('العلامة التجارية غير موجودة', 'Brand not found'), 'error'),
});

const handleDrop = (e) => {
  const picked = e.dataTransfer?.files?.[0];
  if (picked) handleFileChange({ target: { files: [picked], value: '' } });
};

const triggerFileInput = () => {
  fileInput.value.click();
};

const cropOptions = () => ({ defaultRatio: '1:1', fileName: 'brand_logo', title: tx('قص وضبط أبعاد شعار البراند (Crop & Resize)', 'Crop & resize brand logo') });

// Every picked image goes through the crop modal before it is staged for upload.
const handleFileChange = async (e) => {
  const picked = e.target.files?.[0];
  e.target.value = '';
  if (!picked) return;
  const { file, error } = await prepareImage(picked, cropOptions());
  if (error) {
    triggerAlert(error, 'error');
    return;
  }
  form.value.logo = file;
  form.value.remove_logo = false;
  errors.value = { ...errors.value, logo: undefined };
  imagePreview.value = safeObjectUrl(file, imagePreview.value);
};

const recropCurrentImage = async () => {
  const { file, error } = await recropImage(form.value.logo || imagePreview.value, cropOptions());
  if (error) triggerAlert(error, 'error');
  if (!file) return;
  form.value.logo = file;
  imagePreview.value = safeObjectUrl(file, imagePreview.value);
};

const submitForm = async () => {
  const found = validateBrandForm(form.value);
  errors.value = found;
  if (Object.keys(found).length) {
    if (found.name_ar) bilingual.reveal();
    triggerAlert(found.name_ar ? 'الاسم بالعربي مطلوب' : (found.logo ? (found.logo === 'size' ? 'حجم الشعار أكبر من 5MB' : 'نوع الملف غير مدعوم') : 'تحقق من الحقول المدخلة'), 'error');
    return;
  }

  isSubmitting.value = true;
  const payload = toBrandPayload(form.value, { isEdit: isEdit.value, originalProductIds });
  try {
    if (isEdit.value) {
      await adminCatalogService.updateBrand(editingId.value, payload, form.value.logo);
      triggerAlert('تم التحديث بنجاح');
    } else {
      await adminCatalogService.createBrand(payload, form.value.logo);
      triggerAlert('تمت الإضافة بنجاح');
    }
    const known = isEdit.value ? null : idSet(brands.value);
    closeModal();
    await Promise.allSettled([known ? placeNewFirst(known) : fetchBrands(), loadProducts()]);
  } catch (error) {
    triggerAlert(apiErrorMessage(error, 'حدث خطأ أثناء الحفظ'), 'error');
  } finally {
    isSubmitting.value = false;
  }
};

const toggleStatus = async (brand) => {
  busyId.value = brand.id;
  try {
    await adminCatalogService.toggleBrandStatus(brand.id);
    triggerAlert(brand.is_active ? 'تم تعطيل العلامة' : 'تم تفعيل العلامة');
    await fetchBrands();
  } catch (error) {
    triggerAlert(apiErrorMessage(error, 'تعذر تغيير حالة العلامة'), 'error');
  } finally {
    busyId.value = null;
  }
};

const confirmDelete = async (brand) => {
  if (await appDialog.confirm(`هل أنت متأكد من حذف العلامة "${brand.name_i18n?.ar || brand.name}"؟ ستصبح منتجاتها بلا علامة.`, { title: 'تأكيد الحذف', confirmText: 'حذف', cancelText: 'إلغاء' })) {
    try {
      await adminCatalogService.deleteBrand(brand.id);
      triggerAlert('تم حذف العلامة بنجاح');
      await Promise.allSettled([fetchBrands(), loadProducts()]);
    } catch (error) {
      triggerAlert(apiErrorMessage(error, 'لا يمكن حذف العلامة التجارية'), 'error');
    }
  }
};
</script>

<style scoped>
.col-drag { width: 44px; text-align: center; padding-inline: 0.4rem !important; }
.brands-page {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  direction: inherit;
}

/* Page Header */
.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.page-title { font-size: 1.4rem; font-weight: 800; color: #111827; }
.page-subtitle { font-size: 0.85rem; color: #6b7280; }
.add-btn {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  background: #660033;
  color: #fff;
  border: none;
  padding: 0.65rem 1.1rem;
  border-radius: 8px;
  font-family: 'IBM Plex Sans Arabic', sans-serif;
  font-weight: 600;
  font-size: 0.85rem;
  cursor: pointer;
  transition: all 0.2s;
}
.add-btn:hover { background: #4d0026; }

/* Stats */
.stats-cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; }
.stat-card {
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 14px;
  padding: 1.25rem;
  display: flex;
  align-items: center;
  gap: 1rem;
  flex-direction: row-reverse;
  box-shadow: 0 8px 20px rgba(17, 24, 39, 0.06);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}
.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 14px 28px rgba(17, 24, 39, 0.1);
}
.stat-info { flex: 1; display: flex; flex-direction: column; gap: 4px; text-align: start; }
.stat-label { font-size: 0.75rem; font-weight: 700; color: #4b5563; }
.stat-value { display: block; font-size: 1.5rem; font-weight: 800; line-height: 1.2; color: #1f2937; }
.stat-icon-wrapper { width: 46px; height: 46px; border-radius: 10px; display: flex; align-items: center; justify-content: center; }
.total-icon { background: #f0fdf4; color: #16a34a; }
.active-icon { background: #f3f4f6; color: #660033; }

/* Filters */
.filters-row { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: stretch; margin-bottom: -0.5rem; }
.search-box { flex: 1 1 260px; min-width: 0; position: relative; display: flex; align-items: center; }
.filters-columns { flex: 0 0 auto; display: flex; }
.filters-row :deep(.col-btn) { height: 100%; padding: 0.7rem 1rem; border-radius: 8px; font-size: 0.85rem; }
.search-icon { position: absolute; right: 1rem; color: #9ca3af; }
.search-input { width: 100%; padding: 0.7rem 2.8rem 0.7rem 1rem; border: 1px solid #e5e7eb; border-radius: 8px; font-family: 'IBM Plex Sans Arabic', sans-serif; font-size: 0.85rem; outline: none; background: #fff; transition: border-color 0.2s; }
.search-input:focus { border-color: #660033; }
.filter-select { position: relative; display: flex; align-items: center; flex: 0 1 170px; min-width: 140px; }
.form-select { width: 100%; padding: 0.7rem 1rem 0.7rem 2.5rem; border: 1px solid #e5e7eb; border-radius: 8px; background: #fff; font-family: 'IBM Plex Sans Arabic', sans-serif; font-size: 0.85rem; color: #374151; appearance: none; outline: none; cursor: pointer; }
.filter-select .select-icon { position: absolute; left: 1rem; color: #9ca3af; pointer-events: none; }
.select-wrapper { position: relative; display: flex; align-items: center; }
.select-wrapper .form-control { appearance: none; padding-left: 2rem; cursor: pointer; }
.select-wrapper .select-icon { position: absolute; left: 0.8rem; color: #9ca3af; pointer-events: none; }

/* Table */
.table-container { background: #fff; border: 1px solid #e5e7eb; border-radius: 10px; overflow: hidden; }
.data-table { width: 100%; border-collapse: collapse; }
.data-table th, .data-table td { padding: 1rem; text-align: right; border-bottom: 1px solid #f3f4f6; }
.data-table th { background: #f9fafb; font-size: 0.75rem; color: #6b7280; font-weight: 700; }
.data-row:hover td { background: #f3f4f6; }

.col-logo { width: 100px; text-align: center; }
.brand-image { width: 48px; height: 48px; border-radius: 8px; overflow: hidden; background: #f8fafc; border: 1px solid #f1f5f9; margin: 0 auto; }
.brand-image img { width: 100%; height: 100%; object-fit: contain; }
.brand-image :deep(.safe-image-fallback) { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; color: #9ca3af; }
.brand-image :deep(.safe-image-fallback svg) { width: 20px; height: 20px; }

.col-status, .col-order { text-align: center; }
.status-badge { padding: 4px 10px; border-radius: 20px; font-size: 0.7rem; font-weight: 700; }
.active { background: #ecfdf5; color: #047857; } /* 5.5:1 (was #059669, 3.6:1) */
.inactive { background: #f3f4f6; color: #4b5563; }

.actions-group { display: flex; justify-content: flex-start; gap: 0.5rem; }
.action-btn { width: 32px; height: 32px; border-radius: 8px; border: none; background: #f8fafc; cursor: pointer; color: #64748b; display: flex; align-items: center; justify-content: center; transition: all 0.2s; }
.delete-btn:hover { background: #fef2f2; color: #dc2626; }
.edit-btn:hover { background: #f0f9ff; color: #0284c7; }

/* Modals */
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.7);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 1rem;
}
.modal-content {
  background: #fff;
  border-radius: 18px;
  width: 100%;
  max-width: 520px;
  padding: 1.25rem;
  position: relative;
  border: 1px solid rgba(226, 232, 240, 0.9);
  box-shadow: 0 24px 60px rgba(2, 6, 23, 0.25);
  max-height: calc(100vh - 2rem);
  overflow: auto;
}
.modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.25rem 0.25rem 0.75rem;
  border-bottom: 1px solid #f1f5f9;
  margin-bottom: 0.75rem;
}
.modal-header-text {
  flex: 1;
  text-align: right;
}
.modal-close {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  width: 36px;
  height: 36px;
  border-radius: 12px;
  color: #64748b;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  transition: background 0.2s ease, color 0.2s ease, border-color 0.2s ease;
}
.modal-close:hover {
  background: #fff1f2;
  border-color: #fecdd3;
  color: #e11d48;
}
.modal-title { font-weight: 900; text-align: right; margin: 0; color: #0f172a; font-size: 1.15rem; }
.modal-subtitle { font-size: 0.82rem; color: #64748b; text-align: right; margin: 0.35rem 0 0; }

.form-group { margin-bottom: 1.25rem; }
.form-label { display: block; font-size: 0.8rem; font-weight: 700; margin-bottom: 6px; }
.form-control { width: 100%; padding: 0.75rem; border: 1px solid #e2e8f0; border-radius: 10px; font-family: 'IBM Plex Sans Arabic'; outline: none; }
.form-control:focus {
  border-color: rgba(0, 0, 0, 0.6);
  box-shadow: 0 0 0 4px rgba(0,0,0, 0.12);
}
.image-upload-box { border: 2px dashed #e2e8f0; border-radius: 12px; padding: 1.5rem; text-align: center; cursor: pointer; background: #f8fafc; }
.hidden-input { display: none; }
.preview-img { max-height: 100px; border-radius: 8px; }

.form-actions { margin-top: 2rem; display: flex; gap: 1rem; justify-content: stretch; align-items: stretch; }
.btn-cancel { flex: 1; width: auto; padding: 0.85rem; border-radius: 10px; border: 1px solid #e5e7eb; background: #fff; color: #6b7280; font-family: 'IBM Plex Sans Arabic', sans-serif; font-weight: 700; font-size: 0.9rem; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }
.btn-submit { flex: 2; width: auto; min-width: 0; padding: 0.85rem; border-radius: 10px; border: none; background: #660033; color: #fff; font-family: 'IBM Plex Sans Arabic', sans-serif; font-weight: 700; font-size: 0.9rem; cursor: pointer; transition: 0.2s; }
.btn-submit:hover:not(:disabled) { background: #4d0026; }
.btn-submit:disabled, .btn-cancel:disabled { opacity: 0.6; cursor: not-allowed; }
/* picker buttons keep the compact secondary look */
.btn-secondary {
  width: 100%;
  padding: 0.8rem;
  background: #fff;
  color: #0f172a;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  font-weight: 800;
  cursor: pointer;
}
.btn-secondary:hover { background: #f8fafc; border-color: #cbd5e1; }
.btn-secondary:disabled { opacity: 0.7; cursor: not-allowed; }

@media (max-width: 700px) {
  .stats-cards {
    grid-template-columns: 1fr;
  }
  .filters-row { gap: 0.6rem; }
  .search-box { flex: 1 1 100%; }
  .filter-select { flex: 1 1 calc(50% - 0.3rem); min-width: 0; }
  .modal-content {
    max-width: 100%;
  }
}

/* Alerts */
.error { border-right-color: #ef4444; }

/* Brand name cell, badges, product picker */
.brand-name-text { font-weight: 700; color: #111827; display: block; }
.brand-name-sub { font-size: 0.72rem; color: #6b7280; display: block; margin-top: 2px; }
.featured-badge { background: #fff7ed; color: #c2410c; padding: 4px 10px; border-radius: 20px; font-size: 0.7rem; font-weight: 700; }
.not-featured { color: #9ca3af; font-size: 0.8rem; }
.col-products, .col-featured { text-align: center; }
.count-pill { display: inline-block; min-width: 28px; padding: 3px 9px; border-radius: 999px; background: #f3f4f6; color: #374151; font-weight: 700; font-size: 0.78rem; }
.toggle-btn:hover { background: #ecfdf5; color: #059669; }
.check-row { display: flex; align-items: center; gap: 0.5rem; font-size: 0.85rem; font-weight: 600; cursor: pointer; }
.field-error { color: #dc2626; font-size: 0.75rem; margin-top: 4px; display: block; }
.picker-box { border: 1px solid #e2e8f0; border-radius: 12px; background: #fff; overflow: hidden; }
.picker-tools { display: flex; gap: 0.5rem; padding: 0.6rem; border-bottom: 1px solid #f1f5f9; background: #f8fafc; align-items: center; }
.picker-search { flex: 1; padding: 0.5rem 0.75rem; border: 1px solid #e2e8f0; border-radius: 8px; font-family: inherit; outline: none; }
.picker-count { font-size: 0.75rem; color: #6b7280; white-space: nowrap; }
.picker-list { max-height: 260px; overflow: auto; }
.picker-item { display: flex; align-items: center; gap: 0.6rem; padding: 0.55rem 0.8rem; border-bottom: 1px solid #f8fafc; cursor: pointer; font-size: 0.85rem; }
.picker-item:hover { background: #f9fafb; }
.picker-item small { color: #9ca3af; margin-inline-start: auto; font-size: 0.7rem; }
.state-row td { text-align: center; }
.empty-center { display: flex; align-items: center; justify-content: center; min-height: 220px; color: #4b5563; font-size: 1rem; font-weight: 600; }
.brand-skeleton td { padding: 1rem; }
.brand-skeleton span { display: block; height: 14px; border-radius: 6px; background: linear-gradient(90deg, #f3f4f6 25%, #e5e7eb 37%, #f3f4f6 63%); background-size: 400% 100%; animation: brand-shimmer 1.3s ease infinite; }
.brand-skeleton td:nth-child(2) span { height: 36px; }
@keyframes brand-shimmer { 0% { background-position: 100% 50%; } 100% { background-position: 0 50%; } }
:global(.dark) .brand-skeleton span { background: linear-gradient(90deg, #1e293b 25%, #334155 37%, #1e293b 63%); background-size: 400% 100%; }
.picker-empty { padding: 1rem; text-align: center; color: #9ca3af; font-size: 0.82rem; }
.form-hint { font-size: 0.72rem; color: #6b7280; margin-top: 4px; }
.remove-logo-row { margin-top: 0.6rem; }
.link-btn { background: none; border: none; color: #660033; font-weight: 700; cursor: pointer; text-decoration: underline; font-family: inherit; }
.no-logo { color: #9ca3af; line-height: 48px; }
@media (max-width: 900px) { .stats-cards { grid-template-columns: 1fr; } }
</style>
