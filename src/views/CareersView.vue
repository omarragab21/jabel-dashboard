<script setup>
// «الوظائف»: the careers page of the website (title, text, picture and the email CVs are sent to), linked in the
// website footer. Stored in the site settings as careers_*.
import { computed, onMounted, ref } from 'vue';
import { useLocationPage } from '../composables/useLocationPage';
import { provideBilingualForm } from '../composables/useBilingualForm';
import { useUnsavedChanges } from '../composables/useUnsavedChanges';
import { settingsService } from '../services/settingsService';
import { isValidEmail } from '../domain/admins/adminAccount';
import { safeObjectUrl, sanitizeAssetUrl, validateAdminImageFile } from '../utils/adminSecurity';
import BilingualField from '../components/BilingualField.vue';
import '../assets/locations.css';

const { tx, toast, notify, errorText } = useLocationPage();
const bilingual = provideBilingualForm();

const FIELDS = ['title_ar', 'title_en', 'description_ar', 'description_en', 'image', 'email'];
const empty = () => ({ ...Object.fromEntries(FIELDS.map((field) => [field, ''])), is_active: true });
const form = ref(empty());
const saved = ref(JSON.stringify(empty()));
const imageFile = ref(null);
const preview = ref('');
const imageInput = ref(null);
const loading = ref(true);
const loadError = ref('');
const saving = ref(false);
const showErrors = ref(false);
const dirty = computed(() => Boolean(imageFile.value) || JSON.stringify(form.value) !== saved.value);

const errors = computed(() => {
  if (!showErrors.value) return {};
  const list = {};
  if (!form.value.title_ar.trim()) list.title_ar = tx('اكتب عنوان الصفحة بالعربي', 'Enter the Arabic page title');
  if (!form.value.email.trim()) list.email = tx('اكتب الإيميل الذي تصل عليه السير الذاتية', 'Enter the email CVs are sent to');
  else if (!isValidEmail(form.value.email)) list.email = tx('الإيميل غير صالح', 'The email is not valid');
  return list;
});

const load = async () => {
  loading.value = true;
  loadError.value = '';
  try {
    const byKey = new Map((await settingsService.getAdminSettings()).map((row) => [row.key, row.value]));
    const next = empty();
    FIELDS.forEach((field) => { next[field] = String(byKey.get(`careers_${field}`) ?? ''); });
    next.is_active = !['0', 'false'].includes(String(byKey.get('careers_is_active') ?? '1'));
    form.value = next;
    saved.value = JSON.stringify(next);
    preview.value = sanitizeAssetUrl(next.image, '');
  } catch (error) {
    loadError.value = errorText(error, tx('تعذر تحميل الصفحة', 'Could not load the page'));
  } finally {
    loading.value = false;
  }
};
onMounted(load);
useUnsavedChanges({
  dirty,
  saving,
  notify,
  discard: () => {
    removeImage();
    form.value = JSON.parse(saved.value);
    preview.value = sanitizeAssetUrl(form.value.image, '');
    showErrors.value = false;
  },
});

const pickImage = (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  const check = validateAdminImageFile(file);
  if (!check.valid) { notify(check.error, 'error'); event.target.value = ''; return; }
  imageFile.value = file;
  preview.value = safeObjectUrl(file, preview.value);
};
const removeImage = () => {
  preview.value = safeObjectUrl(null, preview.value);
  imageFile.value = null;
  form.value.image = '';
  if (imageInput.value) imageInput.value.value = '';
};

const save = async () => {
  if (saving.value) return;
  showErrors.value = true;
  if (Object.keys(errors.value).length) { bilingual.reveal(); return; }
  saving.value = true;
  try {
    if (imageFile.value) {
      form.value.image = await settingsService.uploadAsset('careers_image', imageFile.value);
      imageFile.value = null;
    }
    const values = Object.fromEntries(FIELDS.map((field) => [`careers_${field}`, form.value[field].trim()]));
    await settingsService.saveSettings({ ...values, careers_is_active: form.value.is_active ? '1' : '0' });
    saved.value = JSON.stringify(form.value);
    showErrors.value = false;
    notify(tx('تم حفظ صفحة الوظائف', 'Careers page saved'));
  } catch (error) {
    notify(errorText(error, tx('تعذر حفظ الصفحة', 'Could not save the page')), 'error');
  } finally {
    saving.value = false;
  }
};
</script>

<template>
  <div class="loc-page" data-testid="careers-page">
    <header class="loc-header">
      <div>
        <h1 class="loc-title page-title">{{ tx('الوظائف', 'Careers') }}</h1>
        <p class="loc-subtitle page-subtitle">{{ tx('صفحة «الوظائف» في الموقع، ورابطها في أسفل الموقع. يرسل الزائر سيرته الذاتية على الإيميل المكتوب هنا.', 'The website “Careers” page, linked in the site footer. Visitors send their CV to the email entered here.') }}</p>
      </div>
      <div class="loc-header-actions">
        <button type="button" class="loc-btn loc-btn-primary" :disabled="loading || saving || !dirty" data-testid="careers-save" @click="save">
          {{ saving ? tx('جاري الحفظ...', 'Saving...') : tx('حفظ التغييرات', 'Save changes') }}
        </button>
      </div>
    </header>

    <div class="loc-card cr-card">
      <div v-if="loading" class="loc-state">{{ tx('جاري التحميل...', 'Loading...') }}</div>
      <div v-else-if="loadError" class="loc-state is-error">
        <div class="loc-state-text">{{ loadError }}</div>
        <button type="button" class="loc-btn loc-btn-primary" @click="load">{{ tx('إعادة المحاولة', 'Try again') }}</button>
      </div>
      <form v-else class="cr-form" novalidate @submit.prevent="save">
        <label class="loc-switch" data-testid="careers-active">
          <input v-model="form.is_active" type="checkbox" />
          <span class="loc-switch-track" aria-hidden="true"></span>
          <span class="loc-switch-text" :class="form.is_active ? 'is-on' : 'is-off'">{{ form.is_active ? tx('الصفحة ظاهرة في الموقع', 'Shown on the website') : tx('الصفحة مخفية من الموقع', 'Hidden from the website') }}</span>
        </label>

        <div class="cr-field">
          <BilingualField class="loc-field" required="ar" :ar="form.title_ar" :en="form.title_en" :invalid-ar="Boolean(errors.title_ar)" testid="careers-title">
            <template #label><label class="loc-label">{{ tx('العنوان', 'Title') }} <span class="loc-req">*</span></label></template>
            <template #default="{ lang }">
              <input v-show="lang === 'ar'" v-model="form.title_ar" class="loc-input" :class="{ 'is-invalid': errors.title_ar }" dir="rtl" placeholder="الوظائف" data-testid="careers-title-ar" />
              <input v-show="lang === 'en'" v-model="form.title_en" class="loc-input" dir="ltr" placeholder="Careers" data-testid="careers-title-en" />
            </template>
          </BilingualField>
          <p v-if="errors.title_ar" class="loc-error cr-error">{{ errors.title_ar }}</p>
        </div>

        <BilingualField class="loc-field" :ar="form.description_ar" :en="form.description_en" testid="careers-description">
          <template #label><label class="loc-label">{{ tx('الوصف', 'Description') }}</label></template>
          <template #default="{ lang }">
            <textarea v-show="lang === 'ar'" v-model="form.description_ar" class="loc-textarea" dir="rtl" rows="6" placeholder="نبحث دائمًا عن كفاءات تنضم إلى فريقنا..." data-testid="careers-description-ar"></textarea>
            <textarea v-show="lang === 'en'" v-model="form.description_en" class="loc-textarea" dir="ltr" rows="6" placeholder="We are always looking for people to join our team..." data-testid="careers-description-en"></textarea>
            <span class="loc-hint">{{ tx('كل سطر جديد يظهر فقرة مستقلة.', 'Each new line shows as its own paragraph.') }}</span>
          </template>
        </BilingualField>

        <div class="loc-field">
          <label class="loc-label" for="careers-email">{{ tx('إيميل استقبال السير الذاتية', 'Email for CVs') }} <span class="loc-req">*</span></label>
          <input id="careers-email" v-model="form.email" type="email" class="loc-input" :class="{ 'is-invalid': errors.email }" dir="ltr" placeholder="careers@example.com" data-testid="careers-email" />
          <p v-if="errors.email" class="loc-error cr-error">{{ errors.email }}</p>
        </div>

        <div class="loc-field">
          <span class="loc-label">{{ tx('الصورة', 'Image') }}</span>
          <button type="button" class="cr-image" :class="{ 'has-image': preview }" data-testid="careers-image" @click="imageInput?.click()">
            <img v-if="preview" :src="preview" alt="" />
            <span v-else>{{ tx('اضغط لاختيار صورة', 'Click to choose an image') }}</span>
          </button>
          <button v-if="preview" type="button" class="cr-remove" @click="removeImage">{{ tx('إزالة الصورة', 'Remove image') }}</button>
          <input ref="imageInput" type="file" hidden accept="image/png,image/jpeg,image/webp,image/avif" @change="pickImage" />
        </div>
      </form>
    </div>

    <div class="alert-toast" :class="[toast.type, { show: toast.show }]" role="status" data-testid="careers-toast">{{ toast.message }}</div>
  </div>
</template>

<style scoped>
.cr-card { padding: 1.5rem; }
.cr-form { display: flex; flex-direction: column; gap: 1.25rem; max-width: 760px; }
.cr-form > .loc-switch { align-self: flex-start; }
.cr-error { margin: 0.4rem 0 0; }
.cr-image { width: 100%; max-width: 420px; aspect-ratio: 7 / 6; padding: 0; border: 2px dashed var(--border-color); border-radius: 12px; background: var(--input-bg); color: var(--text-muted); font: inherit; font-size: 0.85rem; cursor: pointer; overflow: hidden; }
.cr-image.has-image { border-style: solid; }
.cr-image img { width: 100%; height: 100%; object-fit: cover; display: block; }
.cr-remove { align-self: flex-start; padding: 0; border: 0; background: none; color: #b91c1c; font: inherit; font-size: 0.78rem; font-weight: 700; cursor: pointer; }
</style>
