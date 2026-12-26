<template>
  <div class="addons-page" data-testid="addons-page">
    <!-- The list; the add / edit form replaces it as a page of its own (/admin/addons/new, /admin/addons/:id/edit) -->
    <div v-show="!showFormModal" class="list-view" style="display: contents">
    <div class="page-header">
      <div class="header-titles">
        <h2 class="page-title">{{ tx('الإضافات الاختيارية', 'Optional Add-ons') }}</h2>
        <p class="page-subtitle">{{ tx('خيارات إضافية يختارها العميل مع المنتج (نقش، تغليف، لون...) وقد تغيّر السعر', 'Extras a customer can pick with a product (engraving, wrapping, colour...) that may change the price') }}</p>
      </div>
      <button class="add-btn" data-testid="addon-add" @click="openAddModal">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
        {{ tx('إضافة جديدة', 'New add-on') }}
      </button>
    </div>

    <div class="stats-cards">
      <div class="stat-card">
        <div class="stat-icon-wrapper total-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg></div>
        <div class="stat-info"><span class="stat-label">{{ tx('إجمالي الإضافات', 'Total add-ons') }}</span><span class="stat-value" data-testid="addons-total">{{ stats.total }}</span></div>
      </div>
      <div class="stat-card">
        <div class="stat-icon-wrapper active-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg></div>
        <div class="stat-info"><span class="stat-label">{{ tx('الإضافات النشطة', 'Active add-ons') }}</span><span class="stat-value" data-testid="addons-active">{{ stats.active }}</span></div>
      </div>
      <div class="stat-card">
        <div class="stat-icon-wrapper active-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg></div>
        <div class="stat-info"><span class="stat-label">{{ tx('تغيّر السعر', 'Change the price') }}</span><span class="stat-value" data-testid="addons-priced">{{ stats.priced }}</span></div>
      </div>
    </div>

    <div class="filters-row">
      <div class="search-box">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="search-icon"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        <input type="text" v-model="searchQuery" :placeholder="tx('البحث عن اسم الإضافة...', 'Search add-on name...')" class="search-input" data-testid="addon-search" />
      </div>
      <div class="filter-select">
        <select v-model="statusFilter" class="form-select" data-testid="addon-status-filter">
          <option value="">{{ tx('جميع الحالات', 'All Statuses') }}</option>
          <option value="1">{{ tx('نشط', 'Active') }}</option>
          <option value="0">{{ tx('غير نشط', 'Inactive') }}</option>
        </select>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="select-icon"><polyline points="6 9 12 15 18 9"/></svg>
      </div>
    </div>

    <div class="table-container">
      <table class="data-table">
        <thead>
          <tr>
            <th class="col-drag" :title="tx('الترتيب', 'Order')"></th>
            <th class="col-logo">{{ tx('الصورة', 'Image') }}</th>
            <th class="col-name">{{ tx('اسم الإضافة', 'Add-on name') }}</th>
            <th>{{ tx('تأثير السعر', 'Price effect') }}</th>
            <th>{{ tx('إدخال العميل', 'Customer input') }}</th>
            <th class="col-status">{{ tx('الحالة', 'Status') }}</th>
            <th class="col-actions">{{ tx('الإجراءات', 'Actions') }}</th>
          </tr>
        </thead>
        <tbody>
          <template v-if="loading && !addons.length">
            <tr v-for="n in 5" :key="n" class="brand-skeleton" data-testid="addons-skeleton" aria-hidden="true"><td v-for="c in 7" :key="c"><span /></td></tr>
          </template>
          <tr v-else-if="loadFailed" class="state-row" data-testid="addons-error">
            <td colspan="7">{{ tx('تعذر تحميل الإضافات', 'Could not load the add-ons') }} <button type="button" class="link-btn" @click="fetchAddons">{{ tx('إعادة المحاولة', 'Retry') }}</button></td>
          </tr>
          <tr v-else-if="!addons.length" class="state-row empty-row" data-testid="addons-empty">
            <td colspan="7"><div class="empty-center">{{ tx('لا توجد إضافات', 'No add-ons yet') }}</div></td>
          </tr>
          <tr v-else-if="filteredAddons.length === 0" class="state-row empty-row" data-testid="addons-no-match">
            <td colspan="7"><div class="empty-center">{{ tx('لا توجد إضافات مطابقة للبحث', 'No add-ons match your search') }}</div></td>
          </tr>
          <template v-else>
            <tr v-for="addon in filteredAddons" :key="addon.id" class="data-row" data-testid="addon-row" v-bind="drag.rowBindings(addon)">
              <td class="col-drag"><DragHandle :enabled="drag.enabled.value" v-bind="drag.handleBindings(addon)" /></td>
              <td class="col-logo"><div class="brand-logo-cell"><div class="brand-image"><SafeImage :src="addon.image" :alt="label(addon)" /></div></div></td>
              <td class="col-name">
                <span class="brand-name-text">{{ addon.name_i18n.ar || addon.name }}</span>
                <span v-if="addon.name_i18n.en && addon.name_i18n.en !== addon.name_i18n.ar" class="brand-name-sub" dir="ltr">{{ addon.name_i18n.en }}</span>
              </td>
              <td data-testid="addon-price"><span v-if="priceText(addon)" class="count-pill" dir="ltr">{{ priceText(addon) }}</span><span v-else class="not-featured">{{ tx('مجانية', 'Free') }}</span></td>
              <td data-testid="addon-input">{{ inputTypeLabel(addon.input_type) }}<small v-if="addon.input_type !== 'none' && addon.is_input_required"> · {{ tx('إجباري', 'required') }}</small></td>
              <td class="col-status"><span class="status-badge" :class="addon.is_active ? 'active' : 'inactive'">{{ addon.is_active ? tx('نشط', 'Active') : tx('غير نشط', 'Inactive') }}</span></td>
              <td class="col-actions">
                <div class="actions-group">
                  <button class="action-btn toggle-btn" data-testid="addon-toggle" :disabled="busyId === addon.id" @click="toggleStatus(addon)" :title="addon.is_active ? tx('تعطيل', 'Deactivate') : tx('تفعيل', 'Activate')">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M18.36 6.64a9 9 0 1 1-12.73 0"/><line x1="12" y1="2" x2="12" y2="12"/></svg>
                  </button>
                  <button class="action-btn delete-btn" data-testid="addon-delete" @click="confirmDelete(addon)" :title="tx('حذف', 'Delete')">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
                  </button>
                  <button class="action-btn edit-btn" data-testid="addon-edit" @click="openEditModal(addon)" :title="tx('تعديل', 'Edit')">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                  </button>
                </div>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>
    </div><!-- /list-view -->

    <EditorPage
      v-if="showFormModal"
      testid="addon-editor"
      :back-label="tx('الإضافات الاختيارية', 'Optional Add-ons')"
      :title="isEdit ? tx('تعديل إضافة', 'Edit add-on') : tx('إضافة جديدة', 'New add-on')"
      :subtitle="tx('حدد الاسم وتأثير السعر وما يُطلب من العميل إدخاله', 'Set the name, the price effect and what the customer has to enter')"
      @back="requestClose"
    >
      <form @submit.prevent="submitForm" class="brand-form" novalidate>
        <div class="form-group" style="text-align: center;">
          <label class="form-label">{{ tx('الصورة (اختياري)', 'Image (optional)') }}</label>
          <div class="image-upload-box" @click="triggerFileInput" @dragover.prevent @drop.prevent="handleDrop">
            <input type="file" ref="fileInput" @change="handleFileChange" accept="image/jpeg,image/png,image/webp,image/svg+xml" class="hidden-input" data-testid="addon-image-input" />
            <ImageCropModal v-bind="cropModal" @close="closeCrop" @cropped="finishCrop" />
            <div v-if="imagePreview" class="preview-area">
              <img :src="imagePreview" class="preview-img" />
              <div class="preview-actions" @click.stop>
                <ImageCropButton @crop="recropCurrentImage" />
                <button type="button" class="remove-image-btn" data-testid="addon-remove-image" @click="removeImage">{{ tx('حذف الصورة', 'Remove image') }}</button>
              </div>
            </div>
            <div v-else class="upload-placeholder">
              <div class="upload-icon"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg></div>
              <p>{{ tx('إسحب وأفلت الصورة هنا', 'Drag and drop the image here') }}</p>
              <span>{{ tx('أو انقر للاختيار (JPG, PNG, WEBP, SVG حتى 5MB)', 'or click to choose (JPG, PNG, WEBP, SVG up to 5MB)') }}</span>
            </div>
          </div>
          <span v-if="errors.image" id="addon-error-image" class="field-error" role="alert" data-testid="addon-error-image">{{ errText('image', errors.image === 'size' ? tx('حجم الصورة أكبر من 5MB', 'The image is larger than 5MB') : tx('نوع الملف غير مدعوم', 'File type is not supported')) }}</span>
        </div>

        <BilingualField class="form-group" required="ar" :ar="form.name_ar" :en="form.name_en" testid="addon-name">
          <template #label="{ lang }"><label class="form-label" :for="`addon-name-${lang}`">{{ tx('الاسم', 'Name') }} <span class="req">*</span></label></template>
          <template #default="{ lang }">
            <input v-show="lang === 'ar'" id="addon-name-ar" type="text" v-model="form.name_ar" class="form-control" dir="rtl" maxlength="255" :aria-invalid="Boolean(errors.name_ar)" :aria-describedby="errors.name_ar || errors.name_en ? 'addon-error-name' : undefined" placeholder="اسم الإضافة بالعربي" data-testid="addon-name-ar" />
            <input v-show="lang === 'en'" id="addon-name-en" type="text" v-model="form.name_en" class="form-control" dir="ltr" maxlength="255" :aria-invalid="Boolean(errors.name_en)" :aria-describedby="errors.name_ar || errors.name_en ? 'addon-error-name' : undefined" placeholder="Add-on name in English" data-testid="addon-name-en" />
          </template>
        </BilingualField>
        <span v-if="errors.name_ar || errors.name_en" id="addon-error-name" class="field-error" role="alert" data-testid="addon-error-name">{{ nameErrorText }}</span>

        <BilingualField class="form-group" :ar="form.description_ar" :en="form.description_en" testid="addon-description">
          <template #label="{ lang }"><label class="form-label" :for="`addon-description-${lang}`">{{ tx('الوصف (اختياري)', 'Description (optional)') }}</label></template>
          <template #default="{ lang }">
            <textarea v-show="lang === 'ar'" id="addon-description-ar" v-model="form.description_ar" class="form-control" dir="rtl" rows="3" maxlength="1000" :aria-invalid="Boolean(errors.description_ar)" :aria-describedby="errors.description_ar ? 'addon-error-description-ar' : undefined" data-testid="addon-description-ar"></textarea>
            <textarea v-show="lang === 'en'" id="addon-description-en" v-model="form.description_en" class="form-control" dir="ltr" rows="3" maxlength="1000" :aria-invalid="Boolean(errors.description_en)" :aria-describedby="errors.description_en ? 'addon-error-description-en' : undefined" data-testid="addon-description-en"></textarea>
          </template>
        </BilingualField>
        <span v-if="errors.description_ar" id="addon-error-description-ar" class="field-error" role="alert" data-testid="addon-error-description-ar">{{ errText('description_ar', tx('الوصف بالعربي أطول من 1000 حرف', 'The Arabic description is longer than 1000 characters')) }}</span>
        <span v-if="errors.description_en" id="addon-error-description-en" class="field-error" role="alert" data-testid="addon-error-description-en">{{ errText('description_en', tx('الوصف بالإنجليزي أطول من 1000 حرف', 'The English description is longer than 1000 characters')) }}</span>

        <div class="form-group">
          <label class="form-label" for="addon-price-type">{{ tx('تأثير السعر', 'Price effect') }}</label>
          <div class="select-wrapper">
            <select id="addon-price-type" v-model="form.price_modifier_type" class="form-control" :aria-invalid="Boolean(errors.price_modifier_type)" :aria-describedby="errors.price_modifier_type ? 'addon-error-price-type' : undefined" data-testid="addon-price-type">
              <option value="none">{{ tx('مجانية (بدون تغيير)', 'Free (no change)') }}</option>
              <option value="increase">{{ tx('تزيد السعر', 'Adds to the price') }}</option>
              <option value="decrease">{{ tx('تخفض السعر', 'Takes off the price') }}</option>
            </select>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="select-icon"><polyline points="6 9 12 15 18 9"/></svg>
          </div>
          <span v-if="errors.price_modifier_type" id="addon-error-price-type" class="field-error" role="alert" data-testid="addon-error-price-type">{{ errText('price_modifier_type', '') }}</span>
        </div>
        <div v-if="form.price_modifier_type !== 'none'" class="form-group">
          <label class="form-label" for="addon-price-amount">{{ tx('المبلغ', 'Amount') }} <span class="req">*</span></label>
          <input id="addon-price-amount" type="number" min="0" step="0.01" v-model="form.price_modifier" class="form-control" dir="ltr" :aria-invalid="Boolean(errors.price_modifier)" :aria-describedby="errors.price_modifier ? 'addon-error-price' : undefined" data-testid="addon-price-amount" />
          <span v-if="errors.price_modifier" id="addon-error-price" class="field-error" role="alert" data-testid="addon-error-price">{{ errText('price_modifier', tx('أدخل مبلغًا أكبر من صفر', 'Enter an amount above zero')) }}</span>
        </div>

        <div class="form-group">
          <label class="form-label" for="addon-input-type">{{ tx('ما يدخله العميل', 'What the customer enters') }}</label>
          <div class="select-wrapper">
            <select id="addon-input-type" v-model="form.input_type" class="form-control" :aria-invalid="Boolean(errors.input_type)" :aria-describedby="errors.input_type ? 'addon-error-input-type' : undefined" data-testid="addon-input-type">
              <option v-for="type in INPUT_TYPES" :key="type" :value="type">{{ inputTypeLabel(type) }}</option>
            </select>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="select-icon"><polyline points="6 9 12 15 18 9"/></svg>
          </div>
          <span v-if="errors.input_type" id="addon-error-input-type" class="field-error" role="alert" data-testid="addon-error-input-type">{{ errText('input_type', '') }}</span>
        </div>
        <template v-if="form.input_type !== 'none'">
          <div class="form-group"><label class="check-row"><input type="checkbox" v-model="form.is_input_required" data-testid="addon-input-required" /> {{ tx('الإدخال إجباري عند اختيار هذه الإضافة', 'The customer must fill this in when picking the add-on') }}</label></div>
          <BilingualField class="form-group" :ar="form.input_placeholder_ar" :en="form.input_placeholder_en" testid="addon-placeholder">
            <template #label="{ lang }"><label class="form-label" :for="`addon-placeholder-${lang}`">{{ tx('نص التلميح داخل الحقل', 'Hint text inside the field') }}</label></template>
            <template #default="{ lang }">
              <input v-show="lang === 'ar'" id="addon-placeholder-ar" type="text" v-model="form.input_placeholder_ar" class="form-control" dir="rtl" maxlength="255" :aria-invalid="Boolean(errors.input_placeholder_ar)" :aria-describedby="errors.input_placeholder_ar ? 'addon-error-placeholder-ar' : undefined" data-testid="addon-placeholder-ar" />
              <input v-show="lang === 'en'" id="addon-placeholder-en" type="text" v-model="form.input_placeholder_en" class="form-control" dir="ltr" maxlength="255" :aria-invalid="Boolean(errors.input_placeholder_en)" :aria-describedby="errors.input_placeholder_en ? 'addon-error-placeholder-en' : undefined" data-testid="addon-placeholder-en" />
            </template>
          </BilingualField>
          <span v-if="errors.input_placeholder_ar" id="addon-error-placeholder-ar" class="field-error" role="alert" data-testid="addon-error-placeholder-ar">{{ errText('input_placeholder_ar', tx('التلميح بالعربي أطول من 255 حرفًا', 'The Arabic hint is longer than 255 characters')) }}</span>
          <span v-if="errors.input_placeholder_en" id="addon-error-placeholder-en" class="field-error" role="alert" data-testid="addon-error-placeholder-en">{{ errText('input_placeholder_en', tx('التلميح بالإنجليزي أطول من 255 حرفًا', 'The English hint is longer than 255 characters')) }}</span>
          <div v-if="form.input_type === 'select'" class="form-group">
            <label class="form-label" for="addon-options">{{ tx('الخيارات (خيار في كل سطر)', 'Options (one per line)') }} <span class="req">*</span></label>
            <textarea id="addon-options" v-model="form.input_options_text" class="form-control" rows="4" :aria-invalid="Boolean(errors.input_options)" :aria-describedby="errors.input_options ? 'addon-error-options' : undefined" data-testid="addon-options"></textarea>
            <span v-if="errors.input_options" id="addon-error-options" class="field-error" role="alert" data-testid="addon-error-options">{{ errText('input_options', tx('أضف خيارًا واحدًا على الأقل', 'Add at least one option')) }}</span>
          </div>
          <div v-if="form.input_type === 'text' || form.input_type === 'textarea'" class="form-group">
            <label class="form-label" for="addon-max-length">{{ tx('أقصى عدد أحرف (اختياري)', 'Maximum characters (optional)') }}</label>
            <input id="addon-max-length" type="number" min="1" max="2000" step="1" v-model="form.input_max_length" class="form-control" dir="ltr" :aria-invalid="Boolean(errors.input_max_length)" :aria-describedby="errors.input_max_length ? 'addon-error-max' : undefined" data-testid="addon-max-length" />
            <span v-if="errors.input_max_length" id="addon-error-max" class="field-error" role="alert" data-testid="addon-error-max">{{ errText('input_max_length', tx('من 1 إلى 2000', 'From 1 to 2000')) }}</span>
          </div>
        </template>

        <div class="form-group">
          <label class="form-label" for="addon-active">{{ tx('الحالة', 'Status') }}</label>
          <div class="select-wrapper">
            <select id="addon-active" v-model="form.is_active" class="form-control" data-testid="addon-active">
              <option :value="true">{{ tx('نشط', 'Active') }}</option>
              <option :value="false">{{ tx('غير نشط', 'Inactive') }}</option>
            </select>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="select-icon"><polyline points="6 9 12 15 18 9"/></svg>
          </div>
        </div>

        <div class="form-actions">
          <button type="button" class="btn-cancel" data-testid="addon-cancel" @click="requestClose" :disabled="isSubmitting">{{ tx('إلغاء', 'Cancel') }}</button>
          <button type="submit" class="btn-submit" data-testid="addon-save" :disabled="isSubmitting">
            {{ isSubmitting ? tx('جاري الحفظ...', 'Saving...') : (isEdit ? tx('حفظ التعديلات', 'Save Changes') : tx('إضافة', 'Add')) }}
          </button>
        </div>
      </form>
    </EditorPage>

    <div class="alert-toast" data-testid="addon-toast" :class="[alertType, { show: showAlert }]">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="alert-icon">
        <path v-if="alertType === 'success'" d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline v-if="alertType === 'success'" points="22 4 12 14.01 9 11.01"/>
        <circle v-if="alertType === 'error'" cx="12" cy="12" r="10"/><line v-if="alertType === 'error'" x1="12" y1="8" x2="12" y2="12"/><line v-if="alertType === 'error'" x1="12" y1="16" x2="12.01" y2="16"/>
      </svg>
      {{ alertMessage }}
    </div>
  </div>
</template>

<script setup>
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
import { applyPositions, idSet, newFirst, orderPersisted, positionChanges, sortByOrder } from '../domain/reorder';
import { reorderFailureMessage } from '../utils/reorderMessages';
import { useDragReorder } from '../composables/useDragReorder';
import DragHandle from '../components/DragHandle.vue';
import { useEditorRoute } from '../composables/useEditorRoute';
import {
  INPUT_TYPES, addonFormFrom, addonLabel, addonServerErrors, addonStats, emptyAddonForm, filterAddons, priceEffectText, toAddonPayload, validateAddonForm,
} from '../domain/addons/addons';

const appDialog = useDialog();
const { tx, locale } = useAdminText();
const { cropModal, closeCrop, finishCrop, prepareImage, recropImage } = useImageCrop();
const label = (addon) => addonLabel(addon, locale.value === 'en' ? 'en' : 'ar');

const addons = ref([]);
const loading = ref(false);
const loadFailed = ref(false);
const searchQuery = ref('');
const statusFilter = ref('');
const busyId = ref(null);
const bilingual = provideBilingualForm();

const stats = computed(() => addonStats(addons.value));
// In their saved order; the same position twice falls back to the older one first.
const sorted = computed(() => sortByOrder(addons.value, 'sort_order', (a, b) => Number(a.id) - Number(b.id)));
const filteredAddons = computed(() => filterAddons(sorted.value, { search: searchQuery.value, status: statusFilter.value }));
const priceText = (addon) => priceEffectText(addon);
const inputTypeLabel = (type) => ({
  none: tx('بدون إدخال (اختيار فقط)', 'No input (just a tick)'),
  text: tx('نص قصير', 'Short text'),
  textarea: tx('نص طويل', 'Long text'),
  number: tx('رقم', 'Number'),
  date: tx('تاريخ', 'Date'),
  color: tx('لون', 'Colour'),
  select: tx('قائمة اختيارات', 'List of options'),
}[type] || type);

const showFormModal = ref(false);
const isEdit = ref(false);
const editingId = ref(null);
const fileInput = ref(null);
const isSubmitting = ref(false);
const form = ref(emptyAddonForm());
const errors = ref({});
const imagePreview = ref(null);
// A message the server sent for a field (a 422) replaces the built-in one; the field keeps the 'server' flag.
const serverMessages = ref({});
const errText = (key, fallback) => (errors.value[key] === 'server' && serverMessages.value[key]) || fallback;
const nameErrorText = computed(() => {
  const found = errors.value;
  if (found.name_ar === 'server' || found.name_en === 'server') return serverMessages.value.name_ar || serverMessages.value.name_en;
  if (found.name_ar === 'required' || found.name_en === 'required') return tx('الاسم بالعربي والإنجليزي مطلوبان', 'The Arabic and English names are required');
  return tx('الاسم أطول من 255 حرفًا', 'The name is longer than 255 characters');
});

// What the form looked like when it opened, so Cancel / Back can ask before throwing changes away.
const formSnapshot = () => JSON.stringify({ ...form.value, image: form.value.image ? [form.value.image.name, form.value.image.size] : null });
const openedSnapshot = ref('');
const isDirty = () => showFormModal.value && formSnapshot() !== openedSnapshot.value;
// Once a field has been flagged, its message goes away as soon as the value is fixed.
watch(form, () => {
  const flagged = Object.keys(errors.value).filter((key) => errors.value[key]);
  if (!flagged.length) return;
  const now = validateAddonForm(form.value);
  errors.value = Object.fromEntries(flagged.filter((key) => now[key]).map((key) => [key, now[key]]));
  serverMessages.value = {};
}, { deep: true });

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

const getImageUrl = (path) => resolveAssetUrl(path || '');

const fetchAddons = async ({ silent = false, strict = false } = {}) => {
  if (!silent) loading.value = true;
  loadFailed.value = false;
  try {
    addons.value = await adminCatalogService.listAddons();
  } catch (error) {
    // A silent refresh (after a reorder) keeps the table as it is; only the reorder itself reports the problem.
    if (strict) throw error;
    if (silent) return;
    addons.value = [];
    loadFailed.value = true;
    triggerAlert(tx('فشل جلب الإضافات', 'Could not load the add-ons'), 'error');
  } finally {
    loading.value = false;
  }
};
onMounted(() => fetchAddons());

// Drag and drop: the new order shows at once and is saved as positions 1..N (sort_order). If the server does not take
// it, every row goes back to where it was and a message says why. `quiet` is the same without messages.
const reorderAddons = async (list, { quiet = false } = {}) => {
  const changes = positionChanges(list);
  if (!changes.length) return;
  const rollback = applyPositions(changes);
  try {
    for (const { item, position } of changes) await adminCatalogService.updateAddon(item.id, toAddonPayload({ ...addonFormFrom(item), sort_order: position }, { isEdit: true }));
    await fetchAddons({ silent: true, strict: true });
    if (!orderPersisted(list, addons.value)) throw Object.assign(new Error('ORDER_NOT_PERSISTED'), { code: 'ORDER_NOT_PERSISTED' });
    if (!quiet) triggerAlert(tx('تم تحديث ترتيب الإضافات', 'Add-ons order updated'));
  } catch (error) {
    rollback();
    if (!quiet) triggerAlert(reorderFailureMessage(error), 'error');
    await fetchAddons({ silent: true });
  }
};

// A new item comes first in the list.
const placeNewFirst = async (known) => {
  await fetchAddons({ silent: true });
  await reorderAddons(newFirst(sorted.value, known), { quiet: true });
};

const drag = useDragReorder({
  canDrag: computed(() => !searchQuery.value.trim() && !statusFilter.value && addons.value.length > 1),
  siblings: () => sorted.value,
  onReorder: (list) => reorderAddons(list),
});

const resetEditor = () => {
  errors.value = {};
  serverMessages.value = {};
  if (fileInput.value) fileInput.value.value = '';
  bilingual.reset();
};

const openAddModal = () => {
  isEdit.value = false;
  editingId.value = null;
  form.value = emptyAddonForm();
  imagePreview.value = null;
  resetEditor();
  showFormModal.value = true;
  openedSnapshot.value = formSnapshot();
};

const openEditModal = (addon) => {
  isEdit.value = true;
  editingId.value = addon.id;
  form.value = addonFormFrom(addon);
  imagePreview.value = addon.image ? getImageUrl(addon.image) : null;
  resetEditor();
  showFormModal.value = true;
  openedSnapshot.value = formSnapshot();
};

const closeModal = () => {
  showFormModal.value = false;
  imagePreview.value = null;
  resetEditor();
};

// Cancel and Back: unsaved changes are confirmed first.
const requestClose = async () => {
  if (isDirty()) {
    const leave = await appDialog.confirm(
      tx('لديك تعديلات لم تُحفظ. هل تريد تجاهلها والخروج؟', 'You have unsaved changes. Discard them and leave?'),
      { title: tx('تجاهل التعديلات', 'Discard changes'), confirmText: tx('تجاهل والخروج', 'Discard'), cancelText: tx('متابعة التعديل', 'Keep editing') },
    );
    if (!leave) return;
  }
  closeModal();
};

// The form has its own address: /admin/addons/new and /admin/addons/:id/edit.
useEditorRoute({
  base: '/admin/addons',
  isOpen: showFormModal,
  editId: () => (isEdit.value ? editingId.value : ''),
  openAdd: openAddModal,
  openEdit: openEditModal,
  close: closeModal,
  findItem: async (id) => {
    // A list already on screen has it; otherwise ask for this one add-on (no second full list request).
    const loaded = addons.value.find((addon) => String(addon.id) === id);
    if (loaded) return loaded;
    try { return await adminCatalogService.getAddon(id); } catch { return null; }
  },
  notFound: () => triggerAlert(tx('الإضافة غير موجودة', 'Add-on not found'), 'error'),
});

const handleDrop = (e) => {
  const picked = e.dataTransfer?.files?.[0];
  if (picked) handleFileChange({ target: { files: [picked], value: '' } });
};
const triggerFileInput = () => fileInput.value.click();
const cropOptions = () => ({ defaultRatio: '1:1', fileName: 'addon_image', title: tx('قص وضبط أبعاد صورة الإضافة', 'Crop & resize the add-on image') });

const handleFileChange = async (e) => {
  const picked = e.target.files?.[0];
  e.target.value = '';
  if (!picked) return;
  const { file, error } = await prepareImage(picked, cropOptions());
  if (error) { triggerAlert(error, 'error'); return; }
  form.value.image = file;
  form.value.remove_image = false;
  errors.value = { ...errors.value, image: undefined };
  imagePreview.value = safeObjectUrl(file, imagePreview.value);
};

// "Remove image": the preview goes, and the update carries delete_image so the server drops the stored picture too.
const removeImage = () => {
  form.value.image = null;
  form.value.remove_image = Boolean(isEdit.value);
  imagePreview.value = null;
  errors.value = { ...errors.value, image: undefined };
  if (fileInput.value) fileInput.value.value = '';
};

const recropCurrentImage = async () => {
  const { file, error } = await recropImage(form.value.image || imagePreview.value, cropOptions());
  if (error) triggerAlert(error, 'error');
  if (!file) return;
  form.value.image = file;
  imagePreview.value = safeObjectUrl(file, imagePreview.value);
};

const submitForm = async () => {
  const found = validateAddonForm(form.value);
  errors.value = found;
  if (Object.keys(found).length) {
    if (found.name_ar || found.name_en) bilingual.reveal();
    triggerAlert(tx('تحقق من الحقول المدخلة', 'Check the fields'), 'error');
    return;
  }
  isSubmitting.value = true;
  const payload = toAddonPayload(form.value, { isEdit: isEdit.value });
  try {
    if (isEdit.value) {
      await adminCatalogService.updateAddon(editingId.value, payload, form.value.image);
      triggerAlert(tx('تم التحديث بنجاح', 'Updated'));
    } else {
      await adminCatalogService.createAddon(payload, form.value.image);
      triggerAlert(tx('تمت الإضافة بنجاح', 'Added'));
    }
    const known = isEdit.value ? null : idSet(addons.value);
    closeModal();
    if (known) await placeNewFirst(known); else await fetchAddons();
  } catch (error) {
    // 422: each field shows the server's own sentence; whatever has no field goes to the toast.
    const { fields, other } = addonServerErrors(error?.response?.data?.errors);
    const keys = Object.keys(fields);
    if (keys.length) {
      errors.value = Object.fromEntries(keys.map((key) => [key, 'server']));
      serverMessages.value = fields;
      if (fields.name_ar || fields.name_en) bilingual.reveal();
      triggerAlert(other[0] || tx('تحقق من الحقول المدخلة', 'Check the fields'), 'error');
    } else {
      triggerAlert(apiErrorMessage(error, 'حدث خطأ أثناء الحفظ'), 'error');
    }
  } finally {
    isSubmitting.value = false;
  }
};

const toggleStatus = async (addon) => {
  busyId.value = addon.id;
  try {
    await adminCatalogService.toggleAddonStatus(addon.id);
    triggerAlert(addon.is_active ? tx('تم تعطيل الإضافة', 'Add-on deactivated') : tx('تم تفعيل الإضافة', 'Add-on activated'));
    await fetchAddons();
  } catch (error) {
    triggerAlert(apiErrorMessage(error, 'تعذر تغيير حالة الإضافة'), 'error');
  } finally {
    busyId.value = null;
  }
};

const confirmDelete = async (addon) => {
  const name = label(addon);
  if (await appDialog.confirm(tx(`هل أنت متأكد من حذف الإضافة "${name}"؟`, `Delete the add-on "${name}"?`), { title: tx('تأكيد الحذف', 'Confirm delete'), confirmText: tx('حذف', 'Delete'), cancelText: tx('إلغاء', 'Cancel') })) {
    try {
      await adminCatalogService.deleteAddon(addon.id);
      triggerAlert(tx('تم حذف الإضافة', 'Add-on deleted'));
      await fetchAddons();
    } catch (error) {
      triggerAlert(apiErrorMessage(error, 'لا يمكن حذف الإضافة'), 'error');
    }
  }
};
</script>

<style scoped>
.col-drag { width: 44px; text-align: center; padding-inline: 0.4rem !important; }
.addons-page {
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
.not-featured { color: #4b5563; font-size: 0.8rem; } /* 7.5:1 on white (was #9ca3af, 2.5:1) */
.preview-actions { display: flex; align-items: center; justify-content: center; gap: 0.5rem; flex-wrap: wrap; margin-top: 0.625rem; }
.remove-image-btn { padding: 0.45rem 0.8rem; border: 1px solid #fecaca; border-radius: 8px; background: #fff; color: #b91c1c; font-family: inherit; font-size: 0.8rem; font-weight: 700; cursor: pointer; }
.remove-image-btn:hover { background: #fef2f2; }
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
