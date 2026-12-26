<script setup>
// Mobile settings (sidebar > Mobile settings): the splash screen, the loading indicator and the currency of the
// Dr Jabal app. Each page saves only its own `mobile_` keys (domain/mobileSettings.js); the app reads them from
// GET /v1/mobile/settings when it starts.
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import api from '../config/axios';
import settingsService, { assetUrlFrom } from '../services/settingsService';
import { useAdminText } from '../composables/useAdminText';
import { useUnsavedChanges } from '../composables/useUnsavedChanges';
import { localizeMessage } from '../utils/uiMessages';
import { cloneForm, sameForm } from '../domain/formSnapshot';
import BilingualField from '../components/BilingualField.vue';
import SettingsSkeleton from '../components/SettingsSkeleton.vue';
import MobileLoaderPreview from '../components/MobileLoaderPreview.vue';
import splashLogo from '../assets/mobile-splash-logo.svg';
import {
  CURRENCY_POSITIONS, HEX_COLOR, LOADER_STYLES, LOGO_TYPES, MOBILE_FIELDS, defaultOf, effectiveValue, fieldOf,
  filledForm, formFromSettings, formatPrice, logoFileProblem, rgba, sectionPayload, sectionProblem,
} from '../domain/mobileSettings';

const route = useRoute();
const { tx } = useAdminText();

const section = computed(() => route.meta.mobileSection || 'splash');
const sectionMeta = computed(() => ({
  splash: {
    title: tx('شاشة البداية', 'Splash screen'),
    subtitle: tx('أول شاشة تظهر عند فتح التطبيق: أيقونتها وألوانها ونصوصها ومدة ظهورها', 'The first screen when the app opens: its icon, colours, texts and how long it shows'),
  },
  loading: {
    title: tx('شاشة التحميل', 'Loading screen'),
    subtitle: tx('شكل مؤشر التحميل وألوانه، والطبقة الداكنة خلفه، وألوان الهياكل أثناء تحميل الصفحات', 'The loading indicator\'s shape and colours, the dim layer behind it, and the placeholder colours while pages load'),
  },
  currency: {
    title: tx('العملة', 'Currency'),
    subtitle: tx('رمز العملة الذي يظهر بجانب كل سعر في التطبيق ومكانه', 'The currency symbol shown next to every price in the app, and where it goes'),
  },
}[section.value]));

const loading = ref(true);
const loadFailed = ref(false);
const isSaving = ref(false);
const form = ref(filledForm({}));
// What the server holds, to tell whether the page has unsaved changes.
const saved = ref(formFromSettings([]));
// The form as it was loaded or saved. Not `saved`: a key nobody set opens filled with the app's default, which the
// dot on the save button counts as not saved, but the admin typed nothing that could be lost.
const baseline = ref(cloneForm(form.value));
const previewLang = ref('ar');

const fetchSettings = async () => {
  loading.value = true;
  loadFailed.value = false;
  try {
    const list = await settingsService.getAdminSettings();
    saved.value = formFromSettings(list);
    form.value = filledForm(saved.value);
    baseline.value = cloneForm(form.value);
  } catch (error) {
    loadFailed.value = true;
    console.error('Mobile settings load failed:', error);
  } finally {
    loading.value = false;
  }
};
onMounted(fetchSettings);

const sectionKeys = computed(() => (MOBILE_FIELDS[section.value] || []).map((field) => field.key));
const dirty = computed(() => !loading.value && !loadFailed.value && (
  (section.value === 'splash' && logoFile.value !== null)
  || sectionKeys.value.some((key) => String(form.value[key] ?? '') !== String(saved.value[key] ?? ''))
));

const value = (key) => effectiveValue(form.value, key);
const pickerValue = (key) => (HEX_COLOR.test(form.value[key] || '') ? form.value[key] : defaultOf(key));
const isDefault = (key) => !form.value[key] || form.value[key] === defaultOf(key);

// The splash picture chosen on this computer and not uploaded yet (it is uploaded when the page is saved).
const logoFile = ref(null);
const logoPreviewUrl = ref('');
const setLogoFile = (file) => {
  if (logoPreviewUrl.value) URL.revokeObjectURL(logoPreviewUrl.value);
  logoFile.value = file;
  logoPreviewUrl.value = file ? URL.createObjectURL(file) : '';
};
const onLogoChosen = (event) => {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;
  const problem = logoFileProblem(file);
  if (problem) {
    triggerAlert(tx(problem[0], problem[1]), 'error');
    return;
  }
  setLogoFile(file);
};
const removeLogo = () => {
  setLogoFile(null);
  form.value.mobile_splash_logo = '';
};
/** What the preview shows in the white box: the new file, the saved picture, else the app's own icon. */
const logoShown = computed(() => logoPreviewUrl.value || form.value.mobile_splash_logo || '');
const logoChanged = computed(() => Boolean(logoFile.value));
onBeforeUnmount(() => setLogoFile(null));

const uploadLogo = async (file) => {
  const data = new FormData();
  data.append('title', 'mobile_splash_logo');
  data.append('image_file', file);
  const response = await api.post('/v1/dashboard/site-images', data, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 60000 });
  const url = assetUrlFrom(response.data);
  if (!/^https?:\/\//i.test(url)) throw new Error(`The picture upload returned no web address (${url || 'nothing'})`);
  return url;
};

const saveSection = async () => {
  if (loading.value || loadFailed.value) return;
  const problem = sectionProblem(section.value, form.value);
  if (problem) {
    triggerAlert(tx(problem[0], problem[1]), 'error');
    return;
  }
  isSaving.value = true;
  try {
    if (section.value === 'splash' && logoFile.value) {
      try {
        form.value.mobile_splash_logo = await uploadLogo(logoFile.value);
      } catch (error) {
        console.error('Splash logo upload failed:', error);
        triggerAlert(tx('تعذّر رفع الصورة، فلم يُحفظ شيء. حاول مرة أخرى.', 'The picture could not be uploaded, so nothing was saved. Please try again.'), 'error');
        return;
      }
      setLogoFile(null);
    }
    await api.post('/v1/dashboard/settings/bulk', { settings: sectionPayload(section.value, form.value) });
    sectionKeys.value.forEach((key) => { saved.value[key] = form.value[key]; });
    baseline.value = cloneForm(form.value);
    triggerAlert(tx('تم الحفظ. يظهر التغيير في التطبيق عند فتحه في المرة القادمة.', 'Saved. The app shows the change the next time it opens.'));
  } catch (error) {
    console.error('Mobile settings save failed:', error);
    triggerAlert(tx('تعذّر الحفظ. حاول مرة أخرى.', 'Could not save. Please try again.'), 'error');
  } finally {
    isSaving.value = false;
  }
};

const resetSection = () => {
  sectionKeys.value.forEach((key) => { form.value[key] = defaultOf(key); });
  if (section.value === 'splash') setLogoFile(null);
};

// Small helpers for the template.
const colorFields = {
  splash: [
    { key: 'mobile_splash_bg_color', label: ['لون الخلفية', 'Background colour'], hint: ['خلفية شاشة البداية كلها.', 'The whole splash background.'] },
    { key: 'mobile_splash_text_color', label: ['لون النصوص', 'Text colour'], hint: ['الاسم والشعار اللفظي والسطر السفلي.', 'The name, tagline and bottom line.'] },
    { key: 'mobile_splash_logo_bg_color', label: ['لون مربع الشعار', 'Logo box colour'], hint: ['المربع الذي يحمل الشعار في المنتصف.', 'The box that holds the logo in the middle.'] },
  ],
  loader: [
    { key: 'mobile_loader_color', label: ['لون المؤشر', 'Indicator colour'], hint: ['الجزء المتحرك من المؤشر.', 'The moving part of the indicator.'] },
    { key: 'mobile_loader_track_color', label: ['لون المسار', 'Track colour'], hint: ['الحلقة أو الشريط الفاتح خلف المؤشر.', 'The light ring or bar behind the indicator.'] },
    { key: 'mobile_loader_overlay_color', label: ['لون الطبقة الخلفية', 'Dim layer colour'], hint: ['الطبقة التي تغطي الشاشة أثناء التحميل.', 'The layer that covers the screen while loading.'] },
  ],
  skeleton: [
    { key: 'mobile_skeleton_base_color', label: ['لون الهيكل', 'Placeholder colour'], hint: ['لون المربعات الرمادية مكان الصور والنصوص.', 'The grey blocks shown in place of pictures and text.'] },
    { key: 'mobile_skeleton_highlight_color', label: ['لون اللمعة', 'Shine colour'], hint: ['اللمعة التي تمر فوق الهيكل.', 'The shine that sweeps over the placeholders.'] },
  ],
};
const splashTexts = [
  { key: 'mobile_splash_title', label: ['اسم التطبيق', 'App name'] },
  { key: 'mobile_splash_tagline', label: ['الجملة التعريفية', 'Tagline'] },
  { key: 'mobile_splash_footer', label: ['السطر السفلي', 'Bottom line'] },
];
const placeholderOf = (key) => defaultOf(key);
const maxOf = (key) => fieldOf(key)?.max;

const previewText = (base) => value(`${base}_${previewLang.value}`);
const loaderText = computed(() => value(`mobile_loader_text_${previewLang.value}`));
const samplePrices = computed(() => [
  { name: previewLang.value === 'ar' ? 'فيتامين د ٣' : 'Vitamin D3', price: 12.5, old: 15 },
  { name: previewLang.value === 'ar' ? 'شامبو للشعر' : 'Hair shampoo', price: 25, old: null },
]);

// Alert toast
const showAlert = ref(false);
const alertMessage = ref('');
const alertType = ref('success');
const triggerAlert = (message, type = 'success') => {
  alertMessage.value = localizeMessage(message);
  alertType.value = type;
  showAlert.value = true;
  setTimeout(() => { showAlert.value = false; }, 3500);
};

useUnsavedChanges({
  dirty: computed(() => !loading.value && (logoFile.value !== null || !sameForm(form.value, baseline.value))),
  saving: isSaving,
  notify: triggerAlert,
  discard: () => { setLogoFile(null); form.value = cloneForm(baseline.value); },
});
</script>

<template>
  <div class="mobile-settings p-6" :data-section="section">
    <div class="breadcrumb mb-4">
      <span>{{ tx('لوحة التحكم', 'Dashboard') }}</span>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>
      <span>{{ tx('إعدادات الموبايل', 'Mobile settings') }}</span>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>
      <span class="active">{{ sectionMeta.title }}</span>
    </div>

    <div class="header-section mb-6">
      <div class="title-with-icon">
        <div class="icon-box">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="2" width="12" height="20" rx="2.5"/><line x1="11" y1="18" x2="13" y2="18"/></svg>
        </div>
        <div>
          <h1>{{ sectionMeta.title }}</h1>
          <p>{{ sectionMeta.subtitle }}</p>
        </div>
      </div>
      <div class="header-actions">
        <button type="button" class="ghost-btn" :disabled="loading || isSaving" data-testid="mobile-reset" @click="resetSection">
          {{ tx('الرجوع للافتراضي', 'Back to defaults') }}
        </button>
        <button type="button" class="save-btn" :disabled="loading || isSaving || loadFailed" data-testid="mobile-save" @click="saveSection">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
          <span>{{ isSaving ? tx('جارٍ الحفظ...', 'Saving...') : tx('حفظ', 'Save') }}</span>
          <span v-if="dirty && !isSaving" class="dirty-dot" :title="tx('تغييرات غير محفوظة', 'Unsaved changes')"></span>
        </button>
      </div>
    </div>

    <div v-if="loadFailed" class="load-error" data-testid="mobile-load-error">
      <span>{{ tx('تعذّر تحميل الإعدادات من الخادم.', 'Could not load the settings from the server.') }}</span>
      <button type="button" class="ghost-btn" @click="fetchSettings">{{ tx('إعادة المحاولة', 'Try again') }}</button>
    </div>

    <div class="layout">
      <!-- The form -->
      <div class="settings-content" :class="{ 'is-loading': loading }">
        <SettingsSkeleton v-if="loading" />

        <!-- Splash -->
        <div v-else-if="section === 'splash'" class="tab-pane fade-in" data-testid="mobile-splash-pane">
          <h3 class="pane-heading">{{ tx('الألوان', 'Colours') }}</h3>
          <div class="form-grid three">
            <div v-for="item in colorFields.splash" :key="item.key" class="form-group">
              <label>{{ tx(item.label[0], item.label[1]) }}</label>
              <div class="color-field">
                <input type="color" :value="pickerValue(item.key)" :data-testid="`${item.key}-picker`" @input="form[item.key] = $event.target.value.toUpperCase()" />
                <input v-model.trim="form[item.key]" type="text" :placeholder="placeholderOf(item.key)" maxlength="7" class="ltr-input" :data-testid="item.key" />
              </div>
              <small class="field-hint">{{ tx(item.hint[0], item.hint[1]) }} <template v-if="isDefault(item.key)">{{ tx('(الافتراضي)', '(default)') }}</template></small>
            </div>
          </div>

          <h3 class="pane-heading">{{ tx('الأيقونة', 'Icon') }}</h3>
          <div class="logo-field" data-testid="mobile-splash-logo-field">
            <div class="logo-thumb" :style="{ background: value('mobile_splash_logo_bg_color') }">
              <img v-if="logoShown" :src="logoShown" alt="" data-testid="mobile-splash-logo-thumb" :style="{ width: `${value('mobile_splash_logo_scale')}%`, height: `${value('mobile_splash_logo_scale')}%` }" />
              <img v-else :src="splashLogo" alt="" width="43" height="39" />
            </div>
            <div class="logo-actions">
              <div class="logo-buttons">
                <label class="ghost-btn upload-label">
                  <input type="file" :accept="LOGO_TYPES.join(',')" data-testid="mobile-splash-logo-input" @change="onLogoChosen" />
                  {{ logoShown ? tx('تغيير الأيقونة', 'Change icon') : tx('رفع أيقونة', 'Upload icon') }}
                </label>
                <button v-if="logoShown" type="button" class="ghost-btn danger" data-testid="mobile-splash-logo-remove" @click="removeLogo">{{ tx('إزالة', 'Remove') }}</button>
              </div>
              <small class="field-hint">
                <template v-if="logoChanged">{{ tx('ستُرفع الصورة عند الضغط على «حفظ».', 'The picture is uploaded when you press «Save».') }}</template>
                <template v-else-if="!logoShown">{{ tx('الآن تظهر أيقونة التطبيق الأصلية.', 'The app\'s own icon shows now.') }}</template>
                {{ tx('PNG أو JPG أو WebP، حتى 2 ميجابايت. يُفضّل صورة مربعة بخلفية شفافة.', 'PNG, JPG or WebP, up to 2 MB. A square picture with a transparent background works best.') }}
              </small>
              <div v-if="logoShown" class="form-group logo-scale">
                <label>{{ tx('حجم الأيقونة داخل المربع', 'Icon size inside the box') }}: <b class="ltr-num">{{ value('mobile_splash_logo_scale') }}%</b></label>
                <input :value="value('mobile_splash_logo_scale')" type="range" min="30" max="100" step="5" class="range" :style="{ '--fill': `${((value('mobile_splash_logo_scale') - 30) / 70) * 100}%` }" data-testid="mobile_splash_logo_scale" @input="form.mobile_splash_logo_scale = $event.target.value" />
              </div>
            </div>
          </div>

          <h3 class="pane-heading">{{ tx('النصوص', 'Texts') }}</h3>
          <div class="form-grid">
            <BilingualField v-for="item in splashTexts" :key="item.key" class="form-group" :ar="form[`${item.key}_ar`]" :en="form[`${item.key}_en`]" :testid="`${item.key}-field`">
              <template #label><label>{{ tx(item.label[0], item.label[1]) }}</label></template>
              <template #default="{ lang }">
                <input v-show="lang === 'ar'" v-model="form[`${item.key}_ar`]" type="text" dir="rtl" :maxlength="maxOf(`${item.key}_ar`)" :placeholder="placeholderOf(`${item.key}_ar`)" :data-testid="`${item.key}_ar`" @focus="previewLang = 'ar'" />
                <input v-show="lang === 'en'" v-model="form[`${item.key}_en`]" type="text" dir="ltr" class="ltr-input" :maxlength="maxOf(`${item.key}_en`)" :placeholder="placeholderOf(`${item.key}_en`)" :data-testid="`${item.key}_en`" @focus="previewLang = 'en'" />
              </template>
            </BilingualField>
          </div>
          <small class="field-hint">{{ tx('الحقل الفارغ يعرض النص الافتراضي الظاهر بلون باهت.', 'An empty field shows the default text written in grey.') }}</small>

          <h3 class="pane-heading">{{ tx('الظهور', 'Timing') }}</h3>
          <div class="form-grid">
            <div class="form-group">
              <label>{{ tx('مدة ظهور الشاشة', 'How long it shows') }}: <b class="ltr-num">{{ value('mobile_splash_duration') }}</b> {{ tx('ثانية', 's') }}</label>
              <input :value="value('mobile_splash_duration')" type="range" @input="form.mobile_splash_duration = $event.target.value" min="1" max="8" step="0.5" class="range" :style="{ '--fill': `${((value('mobile_splash_duration') - 1) / 7) * 100}%` }" data-testid="mobile_splash_duration" />
              <small class="field-hint">{{ tx('أقل وقت تبقى فيه الشاشة ظاهرة (من 1 إلى 8 ثوانٍ). الافتراضي ثانيتان.', 'The least time the screen stays up (1 to 8 seconds). Default 2 seconds.') }}</small>
            </div>
            <div class="form-group">
              <label>{{ tx('مؤشر تحميل أسفل الشعار', 'Loading indicator under the logo') }}</label>
              <label class="switch-row">
                <span class="toggle-switch">
                  <input type="checkbox" :checked="value('mobile_splash_show_loader') === '1'" data-testid="mobile_splash_show_loader" @change="form.mobile_splash_show_loader = $event.target.checked ? '1' : '0'" />
                  <span class="toggle-slider"></span>
                </span>
                <span>{{ value('mobile_splash_show_loader') === '1' ? tx('ظاهر', 'Shown') : tx('مخفي', 'Hidden') }}</span>
              </label>
              <small class="field-hint">{{ tx('يستخدم شكل ولون المؤشر من صفحة «شاشة التحميل».', 'Uses the indicator shape and colour from the «Loading screen» page.') }}</small>
            </div>
          </div>
        </div>

        <!-- Loading -->
        <div v-else-if="section === 'loading'" class="tab-pane fade-in" data-testid="mobile-loading-pane">
          <h3 class="pane-heading">{{ tx('شكل المؤشر', 'Indicator shape') }}</h3>
          <div class="shape-grid" role="radiogroup">
            <label v-for="item in LOADER_STYLES" :key="item.value" class="shape-card" :class="{ selected: value('mobile_loader_style') === item.value }" :data-testid="`loader-style-${item.value}`">
              <input type="radio" name="loader-style" :value="item.value" :checked="value('mobile_loader_style') === item.value" @change="form.mobile_loader_style = item.value" />
              <span class="shape-stage">
                <MobileLoaderPreview :shape="item.value" :color="value('mobile_loader_color')" :track="value('mobile_loader_track_color')" :size="34" />
              </span>
              <b>{{ tx(item.label[0], item.label[1]) }}</b>
              <small>{{ tx(item.hint[0], item.hint[1]) }}</small>
            </label>
          </div>

          <h3 class="pane-heading">{{ tx('ألوان المؤشر والطبقة', 'Indicator and layer colours') }}</h3>
          <div class="form-grid three">
            <div v-for="item in colorFields.loader" :key="item.key" class="form-group">
              <label>{{ tx(item.label[0], item.label[1]) }}</label>
              <div class="color-field">
                <input type="color" :value="pickerValue(item.key)" :data-testid="`${item.key}-picker`" @input="form[item.key] = $event.target.value.toUpperCase()" />
                <input v-model.trim="form[item.key]" type="text" :placeholder="placeholderOf(item.key)" maxlength="7" class="ltr-input" :data-testid="item.key" />
              </div>
              <small class="field-hint">{{ tx(item.hint[0], item.hint[1]) }}</small>
            </div>
          </div>

          <div class="form-grid">
            <div class="form-group">
              <label>{{ tx('حجم المؤشر', 'Indicator size') }}: <b class="ltr-num">{{ value('mobile_loader_size') }}</b></label>
              <input :value="value('mobile_loader_size')" type="range" @input="form.mobile_loader_size = $event.target.value" min="24" max="80" step="2" class="range" :style="{ '--fill': `${((value('mobile_loader_size') - 24) / 56) * 100}%` }" data-testid="mobile_loader_size" />
            </div>
            <div class="form-group">
              <label>{{ tx('شفافية الطبقة الخلفية', 'Dim layer opacity') }}: <b class="ltr-num">{{ value('mobile_loader_overlay_opacity') }}%</b></label>
              <input :value="value('mobile_loader_overlay_opacity')" type="range" @input="form.mobile_loader_overlay_opacity = $event.target.value" min="0" max="95" step="5" class="range" :style="{ '--fill': `${(value('mobile_loader_overlay_opacity') / 95) * 100}%` }" data-testid="mobile_loader_overlay_opacity" />
            </div>
            <BilingualField class="form-group full-width" :ar="form.mobile_loader_text_ar" :en="form.mobile_loader_text_en" testid="mobile_loader_text-field">
              <template #label><label>{{ tx('نص تحت المؤشر (اختياري)', 'Text under the indicator (optional)') }}</label></template>
              <template #default="{ lang }">
                <input v-show="lang === 'ar'" v-model="form.mobile_loader_text_ar" type="text" dir="rtl" maxlength="40" placeholder="مثال: جارٍ التحميل..." data-testid="mobile_loader_text_ar" @focus="previewLang = 'ar'" />
                <input v-show="lang === 'en'" v-model="form.mobile_loader_text_en" type="text" dir="ltr" class="ltr-input" maxlength="40" placeholder="e.g. Loading..." data-testid="mobile_loader_text_en" @focus="previewLang = 'en'" />
              </template>
            </BilingualField>
          </div>

          <h3 class="pane-heading">{{ tx('الهياكل أثناء تحميل الصفحات', 'Placeholders while pages load') }}</h3>
          <div class="form-grid">
            <div v-for="item in colorFields.skeleton" :key="item.key" class="form-group">
              <label>{{ tx(item.label[0], item.label[1]) }}</label>
              <div class="color-field">
                <input type="color" :value="pickerValue(item.key)" :data-testid="`${item.key}-picker`" @input="form[item.key] = $event.target.value.toUpperCase()" />
                <input v-model.trim="form[item.key]" type="text" :placeholder="placeholderOf(item.key)" maxlength="7" class="ltr-input" :data-testid="item.key" />
              </div>
              <small class="field-hint">{{ tx(item.hint[0], item.hint[1]) }}</small>
            </div>
          </div>
        </div>

        <!-- Currency -->
        <div v-else-if="section === 'currency'" class="tab-pane fade-in" data-testid="mobile-currency-pane">
          <div class="form-grid">
            <BilingualField class="form-group full-width" :ar="form.mobile_currency_symbol_ar" :en="form.mobile_currency_symbol_en" testid="mobile_currency_symbol-field">
              <template #label><label>{{ tx('رمز العملة', 'Currency symbol') }}</label></template>
              <template #default="{ lang }">
                <input v-show="lang === 'ar'" v-model.trim="form.mobile_currency_symbol_ar" type="text" dir="rtl" maxlength="8" placeholder="د.أ" data-testid="mobile_currency_symbol_ar" @focus="previewLang = 'ar'" />
                <input v-show="lang === 'en'" v-model.trim="form.mobile_currency_symbol_en" type="text" dir="ltr" class="ltr-input" maxlength="8" placeholder="JOD" data-testid="mobile_currency_symbol_en" @focus="previewLang = 'en'" />
              </template>
            </BilingualField>
          </div>
          <small class="field-hint">{{ tx('يظهر في كل الأسعار: المنتجات والسلة وإتمام الطلب والطلبات. اترك الحقلين فارغين لاستخدام الدينار الأردني (د.أ / JOD).', 'Shown on every price: products, cart, checkout and orders. Leave both empty to use the Jordanian dinar (د.أ / JOD).') }}</small>

          <h3 class="pane-heading">{{ tx('مكان الرمز', 'Symbol position') }}</h3>
          <div class="position-grid" role="radiogroup">
            <label v-for="item in CURRENCY_POSITIONS" :key="item.value" class="shape-card" :class="{ selected: value('mobile_currency_position') === item.value }" :data-testid="`currency-position-${item.value}`">
              <input type="radio" name="currency-position" :value="item.value" :checked="value('mobile_currency_position') === item.value" @change="form.mobile_currency_position = item.value" />
              <b>{{ tx(item.label[0], item.label[1]) }}</b>
              <span class="price-sample">{{ formatPrice({ ...form, mobile_currency_position: item.value }, 25, previewLang) }}</span>
            </label>
          </div>
        </div>
      </div>

      <!-- Live phone preview -->
      <aside class="preview-col" :aria-label="tx('معاينة على الجوال', 'Phone preview')">
        <div class="preview-head">
          <span>{{ tx('معاينة مباشرة', 'Live preview') }}</span>
          <div class="lang-switch" role="tablist">
            <button type="button" :class="{ on: previewLang === 'ar' }" data-testid="preview-lang-ar" @click="previewLang = 'ar'">ع</button>
            <button type="button" :class="{ on: previewLang === 'en' }" data-testid="preview-lang-en" @click="previewLang = 'en'">EN</button>
          </div>
        </div>

        <div class="ms-phone-wrap">
        <div class="ms-phone" :dir="previewLang === 'ar' ? 'rtl' : 'ltr'">
          <div class="ms-phone-notch"></div>

          <!-- Splash preview -->
          <div v-if="section === 'splash'" class="ms-screen ms-splash" :style="{ background: value('mobile_splash_bg_color'), color: value('mobile_splash_text_color') }" data-testid="preview-splash">
            <div class="ms-splash-center">
              <div class="ms-logo-box" :style="{ background: value('mobile_splash_logo_bg_color') }">
                <img v-if="logoShown" :src="logoShown" alt="" class="ms-logo-img" data-testid="preview-splash-logo" :style="{ width: `${value('mobile_splash_logo_scale')}%`, height: `${value('mobile_splash_logo_scale')}%` }" />
                <img v-else :src="splashLogo" alt="" width="43" height="39" data-testid="preview-splash-logo-default" />
              </div>
              <div class="ms-splash-title" data-testid="preview-splash-title">{{ previewText('mobile_splash_title') }}</div>
              <div class="ms-splash-tagline">{{ previewText('mobile_splash_tagline') }}</div>
              <div v-if="value('mobile_splash_show_loader') === '1'" class="ms-splash-loader">
                <MobileLoaderPreview :shape="value('mobile_loader_style')" :color="value('mobile_splash_text_color')" :track="rgba(value('mobile_splash_text_color'), 30)" :size="28" />
              </div>
            </div>
            <div class="ms-splash-footer">{{ previewText('mobile_splash_footer') }}</div>
          </div>

          <!-- Loading preview: a page underneath, the dim layer and the indicator on top -->
          <div v-else-if="section === 'loading'" class="ms-screen ms-app-screen" data-testid="preview-loading">
            <div class="ms-fake-header"></div>
            <div class="ms-skeleton-area" :style="{ '--sk-base': value('mobile_skeleton_base_color'), '--sk-shine': value('mobile_skeleton_highlight_color') }">
              <div class="ms-sk ms-sk-banner"></div>
              <div class="ms-sk-row"><div class="ms-sk ms-sk-card"></div><div class="ms-sk ms-sk-card"></div></div>
              <div class="ms-sk ms-sk-line"></div>
              <div class="ms-sk ms-sk-line ms-short"></div>
            </div>
            <div class="ms-overlay" :style="{ background: rgba(value('mobile_loader_overlay_color'), value('mobile_loader_overlay_opacity')) }">
              <MobileLoaderPreview :shape="value('mobile_loader_style')" :color="value('mobile_loader_color')" :track="value('mobile_loader_track_color')" :size="value('mobile_loader_size')" />
              <span v-if="loaderText" class="ms-overlay-text" data-testid="preview-loader-text">{{ loaderText }}</span>
            </div>
          </div>

          <!-- Currency preview: product cards and a cart total -->
          <div v-else class="ms-screen ms-app-screen ms-currency" data-testid="preview-currency">
            <div class="ms-fake-title">{{ previewLang === 'ar' ? 'المنتجات' : 'Products' }}</div>
            <div class="ms-product-row">
              <div v-for="item in samplePrices" :key="item.name" class="ms-product">
                <div class="ms-product-img"></div>
                <div class="ms-product-name">{{ item.name }}</div>
                <div class="ms-product-price" data-testid="preview-price">{{ formatPrice(form, item.price, previewLang) }}</div>
                <div v-if="item.old" class="ms-product-old">{{ formatPrice(form, item.old, previewLang) }}</div>
              </div>
            </div>
            <div class="ms-total-bar">
              <span>{{ previewLang === 'ar' ? 'الإجمالي' : 'Total' }}</span>
              <b data-testid="preview-total">{{ formatPrice(form, 37.5, previewLang) }}</b>
            </div>
          </div>
        </div>
        </div>
        <small class="field-hint center">{{ tx('المعاينة تقريبية؛ التطبيق يقرأ الإعدادات المحفوظة عند فتحه.', 'The preview is approximate; the app reads the saved settings when it opens.') }}</small>
      </aside>
    </div>

    <div v-if="showAlert" :class="['alert-toast', alertType, 'show']" role="status" data-testid="mobile-alert">{{ alertMessage }}</div>
  </div>
</template>

<style scoped>
.mobile-settings { font-family: 'IBM Plex Sans Arabic', sans-serif; }
.breadcrumb { display: flex; align-items: center; gap: 8px; font-size: 0.85rem; color: #6b7280; }
.breadcrumb svg { transform: rotate(180deg); color: #d1d5db; }
[dir="ltr"] .breadcrumb svg { transform: none; }
.breadcrumb .active { color: #660033; font-weight: 700; }

.header-section { display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; }
.title-with-icon { display: flex; align-items: center; gap: 12px; }
.title-with-icon h1 { font-size: 1.4rem; font-weight: 800; color: #1f2937; margin: 0; }
.title-with-icon p { color: #6b7280; font-size: 0.85rem; margin: 0; max-width: 620px; }
.icon-box { background: #f3f4f6; color: #660033; width: 44px; height: 44px; border-radius: 12px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.header-actions { display: flex; gap: 10px; }
.save-btn { position: relative; background: #660033; color: white; border: none; padding: 10px 22px; border-radius: 10px; font-weight: 700; cursor: pointer; display: flex; align-items: center; gap: 8px; transition: 0.3s; font-size: 0.9rem; font-family: inherit; }
.save-btn:hover:not(:disabled) { background: #4d0026; transform: translateY(-2px); }
.save-btn:disabled { background: #9ca3af; cursor: not-allowed; }
.dirty-dot { position: absolute; top: -4px; inset-inline-end: -4px; width: 12px; height: 12px; border-radius: 50%; background: #f59e0b; border: 2px solid #fff; }
.ghost-btn { border: 1px solid #e5e7eb; background: white; color: #374151; padding: 10px 16px; border-radius: 10px; font-family: inherit; font-weight: 700; font-size: 0.85rem; cursor: pointer; }
.ghost-btn:hover:not(:disabled) { background: #f9fafb; }
.ghost-btn:disabled { opacity: .5; cursor: not-allowed; }
.load-error { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 18px; border-radius: 12px; background: #fef2f2; color: #991b1b; margin-bottom: 18px; font-weight: 600; }

.layout { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: 24px; align-items: start; }
.settings-content { background: white; border-radius: 20px; padding: 32px; border: 1px solid #f3f4f6; min-width: 0; }
.pane-heading { margin: 30px 0 16px; padding-top: 22px; border-top: 1px solid #f3f4f6; font-size: 1.02rem; font-weight: 800; color: #1f2937; }
.tab-pane > .pane-heading:first-child { margin-top: 0; padding-top: 0; border-top: 0; }

.form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
.form-grid.three { grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); }
.form-group.full-width { grid-column: 1 / -1; }
.form-group label { display: block; font-weight: 700; font-size: 0.9rem; color: #374151; margin-bottom: 10px; }
.form-group input[type=text] { width: 100%; padding: 13px 16px; border: 1px solid #f3f4f6; border-radius: 12px; outline: none; transition: 0.3s; font-family: inherit; font-size: 0.95rem; background: #fafafa; color: #1f2937; }
.form-group input[type=text]:focus { border-color: #660033; background: white; box-shadow: 0 0 0 4px rgba(0,0,0,0.05); }
.form-group input::placeholder { color: #b6bcc6; }
.ltr-input { direction: ltr; text-align: left; }
.ltr-num { direction: ltr; unicode-bidi: isolate; color: #660033; }
.field-hint { display: block; margin-top: 6px; color: #6b7280; font-size: 0.76rem; line-height: 1.5; }
.field-hint.center { text-align: center; margin-top: 12px; }

.color-field { display: flex; align-items: center; gap: 10px; }
.color-field input[type=color] { width: 48px; height: 46px; padding: 4px; flex-shrink: 0; cursor: pointer; border: 1px solid #e5e7eb; border-radius: 12px; background: white; }
.color-field input[type=text] { flex: 1; min-width: 0; }

.range { width: 100%; appearance: none; height: 6px; border-radius: 999px; outline: none; cursor: pointer; background: linear-gradient(to right, #660033 var(--fill, 0%), #e5e7eb var(--fill, 0%)); }
[dir="rtl"] .range { background: linear-gradient(to left, #660033 var(--fill, 0%), #e5e7eb var(--fill, 0%)); }
.range::-webkit-slider-thumb { appearance: none; width: 20px; height: 20px; border-radius: 50%; background: white; border: 3px solid #660033; box-shadow: 0 1px 4px rgba(0,0,0,.2); }
.range::-moz-range-thumb { width: 16px; height: 16px; border-radius: 50%; background: white; border: 3px solid #660033; }

.switch-row { display: flex !important; align-items: center; gap: 12px; font-weight: 600 !important; cursor: pointer; }
.toggle-switch { position: relative; display: inline-block; width: 50px; height: 26px; flex-shrink: 0; }
.toggle-switch input { opacity: 0; width: 0; height: 0; }
.toggle-slider { position: absolute; inset: 0; background: #e5e7eb; border-radius: 34px; transition: .3s; }
.toggle-slider::before { content: ''; position: absolute; height: 20px; width: 20px; inset-inline-start: 3px; bottom: 3px; background: white; border-radius: 50%; transition: .3s; }
.toggle-switch input:checked + .toggle-slider { background: #660033; }
.toggle-slider::before { transition: inset-inline-start .3s; }
.toggle-switch input:checked + .toggle-slider::before { inset-inline-start: 27px; }

.logo-field { display: flex; gap: 20px; align-items: flex-start; }
.logo-thumb { flex: 0 0 96px; width: 96px; height: 96px; border-radius: 24px; display: flex; align-items: center; justify-content: center; border: 1px solid #eef0f3; box-shadow: 0 6px 12px rgba(0,0,0,.08); overflow: hidden; }
.logo-thumb img { object-fit: contain; }
.logo-actions { flex: 1; min-width: 0; }
.logo-buttons { display: flex; gap: 10px; flex-wrap: wrap; }
.upload-label { position: relative; overflow: hidden; display: inline-flex; align-items: center; }
.upload-label input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
.ghost-btn.danger { color: #b91c1c; border-color: #fecaca; }
.logo-scale { margin-top: 14px; max-width: 360px; }
.ms-logo-img { object-fit: contain; }
.shape-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; }
.position-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; max-width: 520px; }
.shape-card { position: relative; display: flex; flex-direction: column; align-items: center; gap: 6px; text-align: center; padding: 14px 10px; border: 1.5px solid #eef0f3; border-radius: 14px; cursor: pointer; transition: .2s; background: #fff; }
.shape-card:hover { border-color: #d8b4c6; }
.shape-card.selected { border-color: #660033; box-shadow: 0 0 0 3px rgba(102,0,51,.08); }
.shape-card input { position: absolute; opacity: 0; pointer-events: none; }
.shape-card b { font-size: 0.85rem; color: #1f2937; }
.shape-card small { font-size: 0.7rem; color: #6b7280; line-height: 1.45; }
.shape-stage { display: flex; align-items: center; justify-content: center; width: 100%; height: 60px; border-radius: 10px; background: #f9fafb; }
.price-sample { font-size: 1rem; font-weight: 800; color: #267b00; direction: ltr; unicode-bidi: plaintext; }

/* Phone preview */
.preview-col { position: sticky; top: 16px; min-width: 0; }
.ms-phone-wrap { display: flex; justify-content: center; }
.preview-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; font-weight: 800; color: #1f2937; font-size: 0.9rem; }
.lang-switch { display: inline-flex; background: #f3f4f6; border-radius: 999px; padding: 3px; }
.lang-switch button { border: 0; background: transparent; font-family: inherit; font-weight: 700; font-size: 0.75rem; padding: 4px 12px; border-radius: 999px; cursor: pointer; color: #6b7280; }
.lang-switch button.on { background: white; color: #660033; box-shadow: 0 1px 3px rgba(0,0,0,.1); }
.ms-phone { position: relative; flex: 0 0 280px; width: 280px; height: 570px; border-radius: 42px; border: 10px solid #111827; background: #111827; overflow: hidden; box-shadow: 0 20px 40px rgba(17,24,39,.18); }
.ms-phone-notch { position: absolute; top: 8px; left: 50%; transform: translateX(-50%); width: 92px; height: 24px; border-radius: 999px; background: #111827; z-index: 3; }
.ms-screen { position: absolute; inset: 0; border-radius: 32px; overflow: hidden; }

.ms-splash { display: flex; flex-direction: column; align-items: center; justify-content: center; transition: background .25s, color .25s; }
.ms-splash-center { display: flex; flex-direction: column; align-items: center; }
.ms-logo-box { width: 84px; height: 84px; border-radius: 21px; display: flex; align-items: center; justify-content: center; box-shadow: 0 8px 8px rgba(0,0,0,.12); transition: background .25s; }
.ms-splash-title { margin-top: 14px; font-size: 1.45rem; font-weight: 800; text-align: center; padding: 0 16px; }
.ms-splash-tagline { margin-top: 4px; font-size: 0.78rem; text-align: center; padding: 0 24px; opacity: .95; }
.ms-splash-loader { margin-top: 26px; height: 32px; display: flex; align-items: center; }
.ms-splash-footer { position: absolute; bottom: 18px; left: 0; right: 0; text-align: center; font-size: 0.72rem; padding: 0 16px; }

.ms-app-screen { background: #f9fafb; }
.ms-fake-header { height: 70px; background: white; border-bottom: 1px solid #f2f4f7; }
.ms-skeleton-area { padding: 14px; display: flex; flex-direction: column; gap: 12px; }
.ms-sk { border-radius: 12px; background: linear-gradient(100deg, var(--sk-base) 35%, var(--sk-shine) 50%, var(--sk-base) 65%); background-size: 300% 100%; animation: sk-shine 1.4s linear infinite; }
.ms-sk-banner { height: 120px; }
.ms-sk-row { display: flex; gap: 10px; }
.ms-sk-card { flex: 1; height: 150px; }
.ms-sk-line { height: 12px; }
.ms-sk-line.ms-short { width: 60%; }
@keyframes sk-shine { from { background-position: 100% 0; } to { background-position: 0 0; } }
.ms-overlay { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; transition: background .25s; }
.ms-overlay-text { color: white; font-size: 0.85rem; font-weight: 600; }

.ms-currency { padding: 48px 14px 0; }
.ms-fake-title { font-weight: 800; color: #1d2939; margin-bottom: 12px; }
.ms-product-row { display: flex; gap: 10px; }
.ms-product { flex: 1; background: white; border-radius: 14px; padding: 8px; border: 1px solid #f2f4f7; }
.ms-product-img { height: 100px; border-radius: 10px; background: #eaecf0; }
.ms-product-name { margin-top: 8px; font-size: 0.75rem; color: #1d2939; font-weight: 600; }
.ms-product-price { margin-top: 4px; font-size: 0.85rem; color: #267b00; font-weight: 800; unicode-bidi: plaintext; }
.ms-product-old { font-size: 0.7rem; color: #98a2b3; text-decoration: line-through; unicode-bidi: plaintext; }
.ms-total-bar { position: absolute; left: 0; right: 0; bottom: 0; display: flex; justify-content: space-between; align-items: center; padding: 16px 18px 26px; background: white; border-top: 1px solid #f2f4f7; font-size: 0.85rem; color: #1d2939; }
.ms-total-bar b { color: #267b00; font-size: 1rem; unicode-bidi: plaintext; }

.fade-in { animation: fadeIn .35s ease-out; }
@keyframes fadeIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }

@media (max-width: 1280px) {
  .shape-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@media (max-width: 1100px) {
  .layout { grid-template-columns: 1fr; }
  .preview-col { position: static; }
}
@media (max-width: 768px) {
  .settings-content { padding: 20px; }
  .form-grid, .form-grid.three { grid-template-columns: 1fr; }
  .shape-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
