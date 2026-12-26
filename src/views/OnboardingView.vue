<script setup>
// «الشاشات الترحيبية»: the screens the app shows once after the splash (domain/mobileOnboarding.js).
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useLocationPage } from '../composables/useLocationPage';
import { useDragReorder } from '../composables/useDragReorder';
import { useUnsavedChanges } from '../composables/useUnsavedChanges';
import { settingsService } from '../services/settingsService';
import { LOGO_TYPES, logoFileProblem } from '../domain/mobileSettings';
import {
  ONBOARDING_KEY, ONBOARDING_MAX, TEXT_MAX, TITLE_MAX, defaultOnboarding, emptyOnboardingPage, onboardingListProblem,
  onboardingPageProblems, onboardingValue, parseOnboarding,
} from '../domain/mobileOnboarding';
import BilingualField from '../components/BilingualField.vue';
import DragHandle from '../components/DragHandle.vue';
import picture1 from '../assets/onboarding-1.jpg';
import picture2 from '../assets/onboarding-2.jpg';
import picture3 from '../assets/onboarding-3.jpg';
import '../assets/locations.css';

const { tx, toast, notify, errorText, confirmDelete } = useLocationPage();
const L = (pair) => (pair ? tx(pair[0], pair[1]) : '');
const BUILTIN = { 1: picture1, 2: picture2, 3: picture3 };

const pages = ref([]);
const savedJson = ref('[]');
const files = ref({}); // page id -> { file, url }: pictures chosen here and uploaded when the page is saved
const loading = ref(true);
const loadError = ref('');
const saving = ref(false);
const showErrors = ref(false);
const dirty = computed(() => Object.keys(files.value).length > 0 || JSON.stringify(pages.value) !== savedJson.value);
const shownCount = computed(() => pages.value.filter((page) => page.is_active).length);

const dropFile = (id) => {
  if (!files.value[id]) return;
  URL.revokeObjectURL(files.value[id].url);
  files.value = Object.fromEntries(Object.entries(files.value).filter(([key]) => key !== id));
};
const dropAllFiles = () => Object.keys(files.value).forEach(dropFile);
onBeforeUnmount(dropAllFiles);
useUnsavedChanges({
  dirty,
  saving,
  notify,
  discard: () => { dropAllFiles(); pages.value = JSON.parse(savedJson.value); showErrors.value = false; },
});

const load = async () => {
  loading.value = true;
  loadError.value = '';
  try {
    pages.value = parseOnboarding(await settingsService.readSetting(ONBOARDING_KEY));
    savedJson.value = JSON.stringify(pages.value);
    dropAllFiles();
    showErrors.value = false;
  } catch (error) {
    loadError.value = errorText(error, tx('تعذر تحميل الشاشات', 'Could not load the screens'));
  } finally {
    loading.value = false;
  }
};
onMounted(load);

const pictureOf = (page) => files.value[page.id]?.url || page.image || BUILTIN[page.builtin] || '';
const problems = (page) => (showErrors.value ? onboardingPageProblems(page, Boolean(files.value[page.id])) : {});

const pickImage = (page, event) => {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;
  const problem = logoFileProblem(file);
  if (problem) { notify(L(problem), 'error'); return; }
  dropFile(page.id);
  files.value = { ...files.value, [page.id]: { file, url: URL.createObjectURL(file) } };
};

const drag = useDragReorder({
  canDrag: computed(() => !saving.value && pages.value.length > 1),
  siblings: () => pages.value,
  onReorder: (list) => { pages.value = list; },
});
// A new screen comes first, like every other list; it is moved by dragging.
const add = () => { pages.value = [emptyOnboardingPage(`p${Date.now().toString(36)}`), ...pages.value]; showErrors.value = false; };
const remove = async (page) => {
  if ((page.title_ar || page.title_en) && !(await confirmDelete(tx(`سيتم حذف شاشة «${page.title_ar || page.title_en}» عند الحفظ.`, `The screen “${page.title_en || page.title_ar}” is removed when you save.`)))) return;
  dropFile(page.id);
  pages.value = pages.value.filter((other) => other.id !== page.id);
};
const reset = () => { dropAllFiles(); pages.value = defaultOnboarding(); showErrors.value = false; };

const save = async () => {
  if (saving.value) return;
  showErrors.value = true;
  if (pages.value.some((page) => Object.keys(problems(page)).length)) {
    notify(tx('راجع الحقول المظللة بالأحمر', 'Check the fields marked in red'), 'error');
    return;
  }
  const problem = onboardingListProblem(pages.value);
  if (problem) { notify(L(problem), 'error'); return; }
  saving.value = true;
  try {
    for (const page of pages.value) {
      if (!files.value[page.id]) continue;
      page.image = await settingsService.uploadAsset(ONBOARDING_KEY, files.value[page.id].file);
      dropFile(page.id);
    }
    await settingsService.saveSetting(ONBOARDING_KEY, onboardingValue(pages.value));
    savedJson.value = JSON.stringify(pages.value);
    showErrors.value = false;
    notify(tx('تم حفظ الشاشات الترحيبية', 'Welcome screens saved'));
  } catch (error) {
    notify(errorText(error, tx('تعذر الحفظ', 'Could not save')), 'error');
  } finally {
    saving.value = false;
  }
};
</script>

<template>
  <div class="loc-page" data-testid="onboarding-page">
    <header class="loc-header">
      <div>
        <h1 class="loc-title page-title">{{ tx('الشاشات الترحيبية', 'Welcome screens') }}</h1>
        <p class="loc-subtitle page-subtitle">{{ tx('الشاشات التي تظهر بعد شاشة البداية في أول مرة يُفتح فيها التطبيق. أضف شاشة أو عدّلها أو أخفِها، واسحبها لتغيير ترتيبها.', 'The screens shown after the splash the first time the app opens. Add, edit or hide a screen, and drag it to change its place.') }}</p>
      </div>
      <div class="loc-header-actions">
        <button type="button" class="loc-btn loc-btn-ghost" :disabled="loading || saving || Boolean(loadError)" data-testid="onboarding-reset" @click="reset">{{ tx('الرجوع للافتراضي', 'Back to defaults') }}</button>
        <button type="button" class="loc-btn loc-btn-primary" :disabled="loading || saving || Boolean(loadError) || !dirty" data-testid="onboarding-save" @click="save">
          {{ saving ? tx('جاري الحفظ...', 'Saving...') : tx('حفظ التغييرات', 'Save changes') }}
        </button>
      </div>
    </header>

    <div class="loc-card ob-card">
      <div v-if="loading" class="loc-state">{{ tx('جاري التحميل...', 'Loading...') }}</div>
      <div v-else-if="loadError" class="loc-state is-error" data-testid="onboarding-error">
        <div class="loc-state-text">{{ loadError }}</div>
        <button type="button" class="loc-btn loc-btn-primary" @click="load">{{ tx('إعادة المحاولة', 'Try again') }}</button>
      </div>
      <template v-else>
        <div class="ob-bar">
          <button type="button" class="loc-btn loc-btn-ghost" :disabled="pages.length >= ONBOARDING_MAX" data-testid="onboarding-add" @click="add">+ {{ tx('إضافة شاشة', 'Add screen') }}</button>
          <span class="loc-hint">{{ tx(`${shownCount} من ${pages.length} ظاهرة · الحد الأقصى ${ONBOARDING_MAX} شاشات`, `${shownCount} of ${pages.length} shown · up to ${ONBOARDING_MAX} screens`) }}</span>
        </div>
        <TransitionGroup tag="ul" name="row-move" class="ob-list">
          <li v-for="(page, index) in pages" :key="page.id" class="ob-row data-row" v-bind="drag.rowBindings(page)" :data-testid="`onboarding-item-${index}`">
            <DragHandle :enabled="drag.enabled.value" v-bind="drag.handleBindings(page)" />
            <div class="ob-picture-col">
              <label class="ob-picture" :class="{ 'is-invalid': problems(page).image, 'has-image': pictureOf(page) }">
                <img v-if="pictureOf(page)" :src="pictureOf(page)" alt="" />
                <span v-else>{{ tx('اختر صورة', 'Choose a picture') }}</span>
                <input type="file" :accept="LOGO_TYPES.join(',')" :data-testid="`onboarding-image-${index}`" @change="pickImage(page, $event)" />
              </label>
              <span v-if="problems(page).image" class="loc-error">{{ L(problems(page).image) }}</span>
              <span v-else class="loc-hint">{{ tx('اضغط لتغيير الصورة', 'Click to change it') }}</span>
            </div>
            <div class="ob-fields">
              <BilingualField class="loc-field" required="ar" :ar="page.title_ar" :en="page.title_en" :invalid-ar="Boolean(problems(page).title_ar)" :invalid-en="Boolean(problems(page).title_en)" :testid="`onboarding-title-${index}`">
                <template #label><label class="loc-label">{{ tx('العنوان', 'Title') }} <span class="loc-req">*</span></label></template>
                <template #default="{ lang }">
                  <input v-show="lang === 'ar'" v-model="page.title_ar" class="loc-input" :class="{ 'is-invalid': problems(page).title_ar }" dir="rtl" :maxlength="TITLE_MAX" :data-testid="`onboarding-title-ar-${index}`" />
                  <input v-show="lang === 'en'" v-model="page.title_en" class="loc-input" :class="{ 'is-invalid': problems(page).title_en }" dir="ltr" :maxlength="TITLE_MAX" :data-testid="`onboarding-title-en-${index}`" />
                </template>
              </BilingualField>
              <span v-if="problems(page).title_ar || problems(page).title_en" class="loc-error">{{ L(problems(page).title_ar || problems(page).title_en) }}</span>
              <BilingualField class="loc-field" :ar="page.text_ar" :en="page.text_en" :invalid-en="Boolean(problems(page).text_en)" :testid="`onboarding-text-${index}`">
                <template #label><label class="loc-label">{{ tx('النص', 'Text') }}</label></template>
                <template #default="{ lang }">
                  <textarea v-show="lang === 'ar'" v-model="page.text_ar" class="loc-textarea" dir="rtl" rows="2" :maxlength="TEXT_MAX"></textarea>
                  <textarea v-show="lang === 'en'" v-model="page.text_en" class="loc-textarea" :class="{ 'is-invalid': problems(page).text_en }" dir="ltr" rows="2" :maxlength="TEXT_MAX"></textarea>
                </template>
              </BilingualField>
              <span v-if="problems(page).text_en" class="loc-error">{{ L(problems(page).text_en) }}</span>
              <label class="loc-switch ob-switch" :data-testid="`onboarding-active-${index}`">
                <input v-model="page.is_active" type="checkbox" />
                <span class="loc-switch-track" aria-hidden="true"></span>
                <span class="loc-switch-text" :class="page.is_active ? 'is-on' : 'is-off'">{{ page.is_active ? tx('ظاهرة', 'Shown') : tx('مخفية', 'Hidden') }}</span>
              </label>
            </div>
            <button type="button" class="loc-icon-btn is-danger" :disabled="pages.length <= 1" :title="tx('حذف', 'Delete')" :aria-label="tx('حذف', 'Delete')" :data-testid="`onboarding-remove-${index}`" @click="remove(page)">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            </button>
          </li>
        </TransitionGroup>
        <p class="loc-hint ob-note">{{ tx('PNG أو JPG أو WebP حتى 2 ميجابايت. يحتاج التطبيق إلى آخر إصدار ليقرأ هذه الشاشات.', 'PNG, JPG or WebP, up to 2 MB. The app needs its latest version to read these screens.') }}</p>
      </template>
    </div>

    <div class="alert-toast" :class="[toast.type, { show: toast.show }]" role="status" data-testid="onboarding-toast">{{ toast.message }}</div>
  </div>
</template>

<style scoped>
.ob-card { padding: 1.25rem; }
.ob-bar { display: flex; align-items: center; gap: 0.85rem; flex-wrap: wrap; margin-bottom: 1rem; }
.ob-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.75rem; }
.ob-row { display: grid; grid-template-columns: auto 150px minmax(0, 1fr) auto; gap: 1rem; align-items: start; padding: 1rem; border: 1px solid var(--border-color); border-radius: 10px; background: var(--bg-card); }
.ob-row.drop-before { box-shadow: 0 -3px 0 var(--primary); }
.ob-row.drop-after { box-shadow: 0 3px 0 var(--primary); }
.ob-picture-col { display: flex; flex-direction: column; gap: 0.4rem; text-align: center; }
.ob-picture { display: flex; align-items: center; justify-content: center; width: 100%; aspect-ratio: 1; border: 2px dashed var(--border-color); border-radius: 12px; background: var(--input-bg); color: var(--text-muted); font-size: 0.8rem; cursor: pointer; overflow: hidden; }
.ob-picture.has-image { border-style: solid; }
.ob-picture.is-invalid { border-color: #dc2626; }
.ob-picture:focus-within { border-color: var(--primary); }
.ob-picture img { width: 100%; height: 100%; object-fit: cover; }
.ob-picture input { position: absolute; width: 1px; height: 1px; opacity: 0; }
.ob-fields { display: flex; flex-direction: column; gap: 0.75rem; min-width: 0; }
.ob-switch { align-self: flex-start; }
.ob-note { margin: 1rem 0 0; }
@media (max-width: 720px) {
  .ob-row { grid-template-columns: auto minmax(0, 1fr) auto; }
  .ob-picture-col { max-width: 150px; }
  .ob-fields { grid-column: 1 / -1; }
}
</style>
