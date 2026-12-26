<template>
  <div class="loc-page" data-testid="blog-categories-page">
    <div v-show="!showForm" class="list-view" style="display: contents">
      <header class="loc-header">
        <div>
          <h1 class="loc-title page-title">{{ tx('تصنيفات المدونة', 'Blog categories') }}</h1>
          <p class="loc-subtitle page-subtitle">{{ tx('أقسام المقالات التي يتصفح بها الزائر المدونة.', 'The sections visitors browse the blog by.') }}</p>
        </div>
        <div class="loc-header-actions">
          <router-link to="/admin/blog" class="loc-btn loc-btn-ghost">{{ tx('المقالات', 'Posts') }}</router-link>
          <button type="button" class="loc-btn loc-btn-primary" data-testid="category-add" @click="openCreate">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
            {{ tx('تصنيف جديد', 'New category') }}
          </button>
        </div>
      </header>

      <div class="loc-card">
        <div v-if="loadError" class="loc-state is-error" data-testid="categories-error">
          <div class="loc-state-title">{{ tx('تعذر تحميل التصنيفات', 'Could not load the categories') }}</div>
          <div class="loc-state-text">{{ loadError }}</div>
          <button type="button" class="loc-btn loc-btn-primary" @click="load">{{ tx('إعادة المحاولة', 'Try again') }}</button>
        </div>
        <div v-else class="loc-table-wrap">
          <table class="loc-table" data-testid="categories-table">
            <thead>
              <tr>
                <th class="col-drag" :title="tx('الترتيب', 'Order')"></th>
                <th>{{ tx('الاسم', 'Name') }}</th>
                <th>{{ tx('المقالات', 'Posts') }}</th>
                <th>{{ tx('الحالة', 'Status') }}</th>
                <th class="loc-th-actions">{{ tx('الإجراءات', 'Actions') }}</th>
              </tr>
            </thead>
            <tbody v-if="loading && !categories.length">
              <tr v-for="n in 3" :key="n" class="loc-skeleton"><td v-for="c in 5" :key="c"><span /></td></tr>
            </tbody>
            <tbody v-else>
              <tr v-for="item in sorted" :key="item.id" class="data-row" :class="{ 'is-off': !item.is_active }" :data-testid="`category-row-${item.id}`" v-bind="drag.rowBindings(item)">
                <td class="col-drag"><DragHandle :enabled="drag.enabled.value" v-bind="drag.handleBindings(item)" /></td>
                <td><strong>{{ item.name_ar }}</strong><span class="loc-name-sub" dir="ltr">{{ item.name_en }}</span></td>
                <td>{{ item.posts_count }}</td>
                <td><span class="loc-switch-text" :class="item.is_active ? 'is-on' : 'is-off'">{{ item.is_active ? tx('ظاهر', 'Shown') : tx('مخفي', 'Hidden') }}</span></td>
                <td>
                  <div class="loc-actions">
                    <button type="button" class="loc-icon-btn" :title="tx('تعديل', 'Edit')" :data-testid="`category-edit-${item.id}`" @click="openEdit(item)">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4z"/></svg>
                    </button>
                    <button type="button" class="loc-icon-btn is-danger" :title="tx('حذف', 'Delete')" :data-testid="`category-delete-${item.id}`" @click="remove(item)">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                    </button>
                  </div>
                </td>
              </tr>
              <tr v-if="!loading && !categories.length">
                <td colspan="5"><div class="loc-state" data-testid="categories-empty"><div class="loc-state-title">{{ tx('لا توجد تصنيفات بعد', 'No categories yet') }}</div></div></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <EditorPage
      v-if="showForm"
      testid="category-editor"
      :back-label="tx('تصنيفات المدونة', 'Blog categories')"
      :title="editing ? tx('تعديل التصنيف', 'Edit category') : tx('تصنيف جديد', 'New category')"
      :subtitle="tx('الاسم مطلوب بالعربي، والإنجليزي اختياري', 'The Arabic name is required; English is optional')"
      @back="closeForm"
    >
      <form class="loc-editor" data-testid="category-form" novalidate @submit.prevent="submit">
        <div class="loc-dialog-body">
          <div v-if="formError" class="loc-banner" role="alert">{{ formError }}</div>
          <BilingualField class="loc-field" required="ar" :ar="form.name_ar" :en="form.name_en" :invalid-ar="!!errors.name_ar" :invalid-en="!!errors.name_en" testid="category-name">
            <template #label="{ lang }"><label class="loc-label" :for="`bc-${lang}`">{{ tx('اسم التصنيف', 'Category name') }} <span class="loc-req">*</span></label></template>
            <template #default="{ lang }">
              <input v-show="lang === 'ar'" id="bc-ar" v-model="form.name_ar" class="loc-input" :class="{ 'is-invalid': errors.name_ar }" dir="rtl" maxlength="255" data-testid="category-name-ar" />
              <input v-show="lang === 'en'" id="bc-en" v-model="form.name_en" class="loc-input" :class="{ 'is-invalid': errors.name_en }" dir="ltr" maxlength="255" data-testid="category-name-en" />
            </template>
          </BilingualField>
          <p v-if="errors.name_ar" class="loc-error">{{ errorFor(errors.name_ar) }}</p>
          <p v-if="errors.name_en" class="loc-error">{{ errorFor(errors.name_en) }}</p>
          <BilingualField class="loc-field" :ar="form.description_ar" :en="form.description_en" testid="category-description">
            <template #label="{ lang }"><label class="loc-label" :for="`bc-desc-${lang}`">{{ tx('وصف (اختياري)', 'Description (optional)') }}</label></template>
            <template #default="{ lang }">
              <textarea v-show="lang === 'ar'" id="bc-desc-ar" v-model="form.description_ar" class="loc-textarea" dir="rtl" rows="2" maxlength="2000"></textarea>
              <textarea v-show="lang === 'en'" id="bc-desc-en" v-model="form.description_en" class="loc-textarea" dir="ltr" rows="2" maxlength="2000"></textarea>
            </template>
          </BilingualField>
          <div>
            <label class="loc-switch" data-testid="category-active">
              <input v-model="form.is_active" type="checkbox" />
              <span class="loc-switch-track" aria-hidden="true"></span>
              <span class="loc-switch-text" :class="form.is_active ? 'is-on' : 'is-off'">{{ form.is_active ? tx('ظاهر', 'Shown') : tx('مخفي', 'Hidden') }}</span>
            </label>
          </div>
        </div>
        <div class="loc-dialog-foot">
          <button type="button" class="loc-btn loc-btn-ghost" @click="closeForm">{{ tx('إلغاء', 'Cancel') }}</button>
          <button type="submit" class="loc-btn loc-btn-primary" :disabled="saving" data-testid="category-submit">{{ saving ? tx('جاري الحفظ...', 'Saving...') : tx('حفظ', 'Save') }}</button>
        </div>
      </form>
    </EditorPage>

    <div class="alert-toast" :class="[toast.type, { show: toast.show }]" role="status" data-testid="categories-toast">{{ toast.message }}</div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import EditorPage from '../components/EditorPage.vue';
import BilingualField from '../components/BilingualField.vue';
import { provideBilingualForm } from '../composables/useBilingualForm';
import { useEditorRoute } from '../composables/useEditorRoute';
import { useLocationPage } from '../composables/useLocationPage';
import { applyPositions, idSet, newFirst, orderPersisted, positionChanges, sortByOrder } from '../domain/reorder';
import { reorderFailureMessage } from '../utils/reorderMessages';
import { useDragReorder } from '../composables/useDragReorder';
import DragHandle from '../components/DragHandle.vue';
import blogService from '../services/blogService';
import { ownEnglish } from '../utils/englishFallback';
import { emptyCategoryForm, toCategoryPayload, validateCategoryForm } from '../domain/blog/blogPost';
import '../assets/locations.css';

const { tx, toast, notify, errorText, confirmDelete } = useLocationPage();

const bilingual = provideBilingualForm();
const categories = ref([]);
const loading = ref(false);
const loadError = ref('');
const sorted = computed(() => sortByOrder(categories.value));
const load = async ({ silent = false, strict = false } = {}) => {
  if (!silent) loading.value = true;
  loadError.value = '';
  try {
    categories.value = await blogService.listCategories();
  } catch (error) {
    if (strict) throw error;
    if (silent) return;
    loadError.value = errorText(error);
  } finally {
    loading.value = false;
  }
};
onMounted(() => load());

// Drag and drop: the new order shows at once and is saved as positions 1..N (sort_order). If the server does not take
// it, every row goes back to where it was and a message says why. `quiet` is the same without messages.
const reorderCategories = async (list, { quiet = false } = {}) => {
  const changes = positionChanges(list);
  if (!changes.length) return;
  const rollback = applyPositions(changes);
  try {
    for (const { item, position } of changes) await blogService.updateCategory(item.id, toCategoryPayload({ ...item, sort_order: position }));
    await load({ silent: true, strict: true });
    if (!orderPersisted(list, categories.value)) throw Object.assign(new Error('ORDER_NOT_PERSISTED'), { code: 'ORDER_NOT_PERSISTED' });
    if (!quiet) notify(tx('تم تحديث ترتيب التصنيفات', 'Categories order updated'));
  } catch (error) {
    rollback();
    if (!quiet) notify(reorderFailureMessage(error), 'error');
    await load({ silent: true });
  }
};

// A new item comes first in the list.
const placeNewFirst = async (known) => {
  await load({ silent: true });
  await reorderCategories(newFirst(sorted.value, known), { quiet: true });
};

const drag = useDragReorder({
  canDrag: computed(() => categories.value.length > 1),
  siblings: () => sorted.value,
  onReorder: (list) => reorderCategories(list),
});

const showForm = ref(false);
const editing = ref(null);
const form = ref(emptyCategoryForm());
const errors = ref({});
const formError = ref('');
const saving = ref(false);
const errorFor = (reason) => (reason === 'arabic_in_english' ? tx('اكتب هذا الحقل بالإنجليزية فقط', 'Use English letters only') : tx('هذا الحقل مطلوب', 'This field is required'));

const open = (item) => {
  editing.value = item;
  form.value = item ? { ...emptyCategoryForm(), ...item, name_en: ownEnglish(item.name_en, item.name_ar) } : emptyCategoryForm();
  errors.value = {};
  formError.value = '';
  bilingual.reset();
  showForm.value = true;
};
const openCreate = () => open(null);
const openEdit = (item) => open(item);
const closeForm = () => { if (!saving.value) showForm.value = false; };

useEditorRoute({
  base: '/admin/blog-categories',
  isOpen: showForm,
  editId: () => editing.value?.id,
  openAdd: openCreate,
  openEdit,
  close: () => { showForm.value = false; },
  findItem: async (id) => {
    if (!categories.value.length) await load();
    return categories.value.find((item) => String(item.id) === id) || null;
  },
  notFound: () => notify(tx('التصنيف غير موجود', 'Category not found'), 'error'),
});

const submit = async () => {
  if (saving.value) return;
  formError.value = '';
  errors.value = validateCategoryForm(form.value);
  if (Object.keys(errors.value).length) { bilingual.reveal(); return; }
  saving.value = true;
  try {
    const payload = toCategoryPayload(form.value);
    if (editing.value) await blogService.updateCategory(editing.value.id, payload);
    else await blogService.createCategory(payload);
    notify(tx('تم حفظ التصنيف', 'Category saved'));
    const known = editing.value ? null : idSet(categories.value);
    showForm.value = false;
    if (known) placeNewFirst(known); else load();
  } catch (error) {
    formError.value = errorText(error, tx('تعذر حفظ التصنيف', 'Could not save the category'));
  } finally {
    saving.value = false;
  }
};

const remove = async (item) => {
  const message = item.posts_count
    ? tx(`في هذا التصنيف ${item.posts_count} مقال. سيتم حذف التصنيف «${item.name_ar}».`, `${item.posts_count} posts are in this category. “${item.name_en}” will be deleted.`)
    : tx(`سيتم حذف التصنيف «${item.name_ar}» نهائيًا.`, `“${item.name_en}” will be deleted permanently.`);
  if (!(await confirmDelete(message))) return;
  try {
    await blogService.removeCategory(item.id);
    categories.value = categories.value.filter((row) => row.id !== item.id);
    notify(tx('تم حذف التصنيف', 'Category deleted'));
  } catch (error) {
    notify(errorText(error, tx('تعذر حذف التصنيف', 'Could not delete the category')), 'error');
  }
};
</script>
