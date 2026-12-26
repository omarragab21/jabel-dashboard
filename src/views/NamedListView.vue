<script setup>
// Edits one short list of names kept in the site settings (route.meta.namedList, see domain/namedLists.js):
// the subjects of the contact form.
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useLocationPage } from '../composables/useLocationPage';
import { useDragReorder } from '../composables/useDragReorder';
import { useUnsavedChanges } from '../composables/useUnsavedChanges';
import { settingsService } from '../services/settingsService';
import { NAMED_LISTS, parseNamedList } from '../domain/namedLists';
import DragHandle from '../components/DragHandle.vue';
import '../assets/locations.css';

const route = useRoute();
const { tx, toast, notify, errorText } = useLocationPage();
// The page stays cached while another one is open: it keeps its own list.
const config = NAMED_LISTS[route.meta.namedList] || NAMED_LISTS.contactSubjects;
const L = (pair) => tx(pair[0], pair[1]);

const items = ref([]);
const savedJson = ref('[]');
const loading = ref(true);
const saving = ref(false);
const loadError = ref('');
const showErrors = ref(false);
const dirty = computed(() => JSON.stringify(items.value) !== savedJson.value);

const ARABIC_LETTERS = /[؀-ۿ]/;
const problem = (item, field) => {
  const text = item[field].trim();
  if (field === 'name_ar' && !text) return tx('الاسم بالعربي مطلوب', 'The Arabic name is required');
  if (field === 'name_en' && ARABIC_LETTERS.test(text)) return tx('اكتب هذا الحقل بالإنجليزية فقط', 'Use English letters only');
  return '';
};

const show = (list) => {
  items.value = list;
  savedJson.value = JSON.stringify(list);
  showErrors.value = false;
};
useUnsavedChanges({ dirty, saving, notify, discard: () => show(JSON.parse(savedJson.value)) });

const load = async () => {
  loading.value = true;
  loadError.value = '';
  try {
    show(parseNamedList(await settingsService.readSetting(config.key), config));
  } catch (error) {
    loadError.value = errorText(error, tx('تعذر تحميل القائمة', 'Could not load the list'));
  } finally {
    loading.value = false;
  }
};
watch(() => route.name, load, { immediate: true, once: true });

const drag = useDragReorder({
  canDrag: computed(() => !saving.value && items.value.length > 1),
  siblings: () => items.value,
  onReorder: (list) => { items.value = list; },
});
const add = () => {
  // A new row comes first, like every other list.
  items.value = [{ id: `s${Date.now().toString(36)}`, name_ar: '', name_en: '' }, ...items.value];
  showErrors.value = false;
};
const remove = (item) => { items.value = items.value.filter((other) => other !== item); };

const save = async () => {
  if (saving.value) return;
  showErrors.value = true;
  if (items.value.some((item) => problem(item, 'name_ar') || problem(item, 'name_en'))) {
    notify(tx('راجع الأسماء المظللة بالأحمر', 'Check the names marked in red'), 'error');
    return;
  }
  if (items.value.length < config.minimum) { notify(L(config.empty), 'error'); return; }
  saving.value = true;
  try {
    const list = items.value.map((item) => ({ ...item, name_ar: item.name_ar.trim(), name_en: item.name_en.trim() }));
    await settingsService.saveSetting(config.key, list);
    show(list);
    notify(tx('تم الحفظ', 'Saved'));
  } catch (error) {
    notify(errorText(error, tx('تعذر الحفظ', 'Could not save')), 'error');
  } finally {
    saving.value = false;
  }
};
</script>

<template>
  <div class="loc-page" :data-testid="`named-list-${config.key}`">
    <header class="loc-header">
      <div>
        <h1 class="loc-title page-title">{{ L(config.title) }}</h1>
        <p class="loc-subtitle page-subtitle">{{ L(config.subtitle) }}</p>
      </div>
      <div class="loc-header-actions">
        <button type="button" class="loc-btn loc-btn-primary" :disabled="loading || saving || !dirty" data-testid="named-list-save" @click="save">
          {{ saving ? tx('جاري الحفظ...', 'Saving...') : tx('حفظ التغييرات', 'Save changes') }}
        </button>
      </div>
    </header>

    <div class="loc-card nl-card">
      <div v-if="loading" class="loc-state">{{ tx('جاري التحميل...', 'Loading...') }}</div>
      <div v-else-if="loadError" class="loc-state is-error">
        <div class="loc-state-text">{{ loadError }}</div>
        <button type="button" class="loc-btn loc-btn-primary" @click="load">{{ tx('إعادة المحاولة', 'Try again') }}</button>
      </div>
      <template v-else>
        <button type="button" class="loc-btn loc-btn-ghost nl-add" data-testid="named-list-add" @click="add">+ {{ L(config.add) }}</button>
        <p v-if="!items.length" class="nl-empty">{{ L(config.empty) }}</p>
        <TransitionGroup v-else tag="ul" name="row-move" class="nl-list">
          <li v-for="(item, index) in items" :key="item.id" class="nl-row data-row" v-bind="drag.rowBindings(item)" :data-testid="`named-item-${index}`">
            <DragHandle :enabled="drag.enabled.value" v-bind="drag.handleBindings(item)" />
            <div class="loc-field">
              <label class="loc-label" :for="`nl-ar-${item.id}`">{{ L(config.item) }} {{ tx('بالعربي', 'in Arabic') }} <span class="loc-req">*</span></label>
              <input :id="`nl-ar-${item.id}`" v-model="item.name_ar" class="loc-input" :class="{ 'is-invalid': showErrors && problem(item, 'name_ar') }" dir="rtl" maxlength="80" />
              <span v-if="showErrors && problem(item, 'name_ar')" class="loc-error">{{ problem(item, 'name_ar') }}</span>
            </div>
            <div class="loc-field">
              <label class="loc-label" :for="`nl-en-${item.id}`">{{ L(config.item) }} {{ tx('بالإنجليزي', 'in English') }}</label>
              <input :id="`nl-en-${item.id}`" v-model="item.name_en" class="loc-input" :class="{ 'is-invalid': showErrors && problem(item, 'name_en') }" dir="ltr" maxlength="80" />
              <span v-if="showErrors && problem(item, 'name_en')" class="loc-error">{{ problem(item, 'name_en') }}</span>
            </div>
            <button type="button" class="loc-icon-btn is-danger" :disabled="items.length <= config.minimum" :title="tx('حذف', 'Delete')" :aria-label="tx('حذف', 'Delete')" :data-testid="`named-remove-${index}`" @click="remove(item)">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            </button>
          </li>
        </TransitionGroup>
      </template>
    </div>

    <div class="alert-toast" :class="[toast.type, { show: toast.show }]" role="status" data-testid="named-list-toast">{{ toast.message }}</div>
  </div>
</template>

<style scoped>
.nl-card { padding: 1.25rem; }
.nl-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.75rem; }
.nl-row { display: grid; grid-template-columns: auto 1fr 1fr auto; gap: 0.85rem; align-items: end; padding: 1rem; border: 1px solid var(--border-color); border-radius: 10px; background: var(--bg-card); }
.nl-row > :first-child, .nl-row > .loc-icon-btn { margin-bottom: 0.3rem; }
.nl-row.drop-before { box-shadow: 0 -3px 0 var(--primary); }
.nl-row.drop-after { box-shadow: 0 3px 0 var(--primary); }
.nl-add { margin-bottom: 1rem; }
.nl-empty { margin: 0; color: var(--text-muted); font-size: 0.86rem; }
@media (max-width: 640px) {
  .nl-row { grid-template-columns: auto 1fr auto; }
  .nl-row .loc-field { grid-column: 1 / -1; grid-row: auto; }
}
</style>
