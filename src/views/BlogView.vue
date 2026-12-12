<template>
  <div class="loc-page" data-testid="blog-page">
    <!-- The list; the add / edit form replaces it as a page of its own (/admin/blog/new, /admin/blog/:id/edit) -->
    <div v-show="!showForm" class="list-view" style="display: contents">
      <header class="loc-header">
        <div>
          <h1 class="loc-title page-title">{{ tx('المدونة', 'Blog') }}</h1>
          <p class="loc-subtitle page-subtitle">{{ tx('مقالات الموقع والتطبيق: غلاف وعنوان ونص وتصنيف. المنشور منها يظهر في المدونة على الموقع وفي أخبار التطبيق.', 'Articles for the website and the app: a cover, a title, a body and a category. Published ones show on the website blog and in the app news.') }}</p>
        </div>
        <div class="loc-header-actions">
          <button type="button" class="loc-btn loc-btn-ghost" :disabled="loading" data-testid="blog-refresh" @click="load">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36L21 8"/><path d="M21 3v5h-5"/></svg>
            {{ tx('تحديث', 'Refresh') }}
          </button>
          <router-link to="/admin/blog-categories" class="loc-btn loc-btn-ghost" data-testid="blog-categories-link">{{ tx('التصنيفات', 'Categories') }}</router-link>
          <button type="button" class="loc-btn loc-btn-primary" data-testid="blog-add" @click="openCreate">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
            {{ tx('مقال جديد', 'New post') }}
          </button>
        </div>
      </header>

      <section class="loc-stats" aria-label="stats">
        <div class="loc-stat"><span class="loc-stat-icon is-brand"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/></svg></span><div><div class="loc-stat-label">{{ tx('كل المقالات', 'All posts') }}</div><div class="loc-stat-value" data-testid="blog-total">{{ posts.length }}</div></div></div>
        <div class="loc-stat"><span class="loc-stat-icon is-ok"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6 9 17l-5-5"/></svg></span><div><div class="loc-stat-label">{{ tx('منشورة', 'Published') }}</div><div class="loc-stat-value" data-testid="blog-published">{{ publishedCount }}</div></div></div>
        <div class="loc-stat"><span class="loc-stat-icon is-off"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg></span><div><div class="loc-stat-label">{{ tx('مسودات', 'Drafts') }}</div><div class="loc-stat-value" data-testid="blog-drafts">{{ posts.length - publishedCount }}</div></div></div>
      </section>

      <div class="loc-toolbar">
        <label class="loc-search">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>
          <input v-model.trim="query" class="loc-input" type="search" :placeholder="tx('ابحث في العنوان أو المقتطف...', 'Search the title or the excerpt...')" data-testid="blog-search" />
        </label>
        <select v-model="status" class="loc-select" data-testid="blog-status-filter" :aria-label="tx('الحالة', 'Status')">
          <option value="">{{ tx('كل الحالات', 'All statuses') }}</option>
          <option value="published">{{ tx('منشور', 'Published') }}</option>
          <option value="draft">{{ tx('مسودة', 'Draft') }}</option>
          <option value="scheduled">{{ tx('مجدول', 'Scheduled') }}</option>
          <option value="archived">{{ tx('مؤرشف', 'Archived') }}</option>
        </select>
        <select v-model="category" class="loc-select" data-testid="blog-category-filter" :aria-label="tx('التصنيف', 'Category')">
          <option value="">{{ tx('كل التصنيفات', 'All categories') }}</option>
          <option v-for="item in categories" :key="item.id" :value="String(item.id)">{{ nameOf(item) }}</option>
        </select>
      </div>

      <div class="loc-card">
        <div v-if="loadError" class="loc-state is-error" data-testid="blog-error">
          <div class="loc-state-title">{{ tx('تعذر تحميل المدونة', 'Could not load the blog') }}</div>
          <div class="loc-state-text">{{ loadError }}</div>
          <button type="button" class="loc-btn loc-btn-primary" @click="load">{{ tx('إعادة المحاولة', 'Try again') }}</button>
        </div>
        <div v-else class="loc-table-wrap">
          <table class="loc-table" data-testid="blog-table">
            <thead>
              <tr>
                <th>{{ tx('الغلاف', 'Cover') }}</th>
                <th>{{ tx('العنوان', 'Title') }}</th>
                <th>{{ tx('التصنيف', 'Category') }}</th>
                <th>{{ tx('تاريخ النشر', 'Date') }}</th>
                <th>{{ tx('الحالة', 'Status') }}</th>
                <th class="loc-th-actions">{{ tx('الإجراءات', 'Actions') }}</th>
              </tr>
            </thead>
            <tbody v-if="loading && !posts.length">
              <tr v-for="n in 3" :key="n" class="loc-skeleton"><td v-for="c in 6" :key="c"><span /></td></tr>
            </tbody>
            <tbody v-else>
              <tr v-for="post in visiblePosts" :key="post.id" :class="{ 'is-off': post.status !== 'published' }" :data-testid="`blog-row-${post.id}`">
                <td>
                  <img v-if="safeImage(post.cover_image)" :src="safeImage(post.cover_image)" class="blog-thumb" alt="" loading="lazy" />
                  <span v-else class="blog-thumb is-empty" aria-hidden="true">—</span>
                </td>
                <td>
                  <button type="button" class="blog-title-btn" @click="openEdit(post)">{{ titleOf(post) }}</button>
                  <span class="loc-name-sub" dir="ltr">/blog/{{ post.slug }}</span>
                </td>
                <td>{{ post.category ? nameOf(post.category) : '—' }}</td>
                <td class="blog-date">{{ post.published_at || '—' }}</td>
                <td>
                  <label class="loc-switch" :class="{ 'is-busy': pendingId === post.id }" :data-testid="`blog-toggle-${post.id}`">
                    <input type="checkbox" :checked="post.status === 'published'" :disabled="pendingId === post.id" :aria-label="tx('نشر المقال', 'Publish the post')" @change="togglePublish(post)" />
                    <span class="loc-switch-track" aria-hidden="true"></span>
                    <span class="loc-switch-text" :class="post.status === 'published' ? 'is-on' : 'is-off'">{{ statusText(post.status) }}</span>
                  </label>
                </td>
                <td>
                  <div class="loc-actions">
                    <a v-if="siteLink(post)" class="loc-icon-btn" :href="siteLink(post)" target="_blank" rel="noopener noreferrer" :title="tx('عرض على الموقع', 'View on the website')">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                    </a>
                    <button type="button" class="loc-icon-btn" :title="tx('تعديل', 'Edit')" :data-testid="`blog-edit-${post.id}`" @click="openEdit(post)">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4z"/></svg>
                    </button>
                    <button type="button" class="loc-icon-btn is-danger" :title="tx('حذف', 'Delete')" :disabled="pendingId === post.id" :data-testid="`blog-delete-${post.id}`" @click="remove(post)">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                    </button>
                  </div>
                </td>
              </tr>
              <tr v-if="!loading && !visiblePosts.length">
                <td colspan="6">
                  <div class="loc-state" data-testid="blog-empty">
                    <template v-if="posts.length">
                      <div class="loc-state-title">{{ tx('لا توجد نتائج', 'No matching posts') }}</div>
                    </template>
                    <template v-else>
                      <div class="loc-state-title">{{ tx('لا توجد مقالات بعد', 'No posts yet') }}</div>
                      <div class="loc-state-text">{{ tx('اكتب أول مقال ليظهر في مدونة الموقع.', 'Write the first post for the website blog.') }}</div>
                      <button type="button" class="loc-btn loc-btn-primary" @click="openCreate">{{ tx('مقال جديد', 'New post') }}</button>
                    </template>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div><!-- /list-view -->

    <EditorPage
      v-if="showForm"
      testid="blog-editor"
      :back-label="tx('المدونة', 'Blog')"
      :title="editing ? tx('تعديل المقال', 'Edit post') : tx('مقال جديد', 'New post')"
      :subtitle="tx('العنوان والنص مطلوبان بالعربي، والإنجليزي اختياري.', 'The Arabic title and body are required; English is optional.')"
      @back="closeForm"
    >
      <form class="loc-editor" data-testid="blog-form" novalidate @submit.prevent="submit">
        <div class="loc-dialog-body">
          <div v-if="formError" class="loc-banner" role="alert" data-testid="blog-form-error">{{ formError }}</div>

          <div class="blog-top">
            <div class="loc-field blog-cover-field">
              <span class="loc-label">{{ tx('صورة الغلاف', 'Cover picture') }}</span>
              <button type="button" class="blog-cover" :class="{ 'has-image': previewCover }" data-testid="blog-cover-pick" @click="coverInput?.click()">
                <img v-if="previewCover" :src="previewCover" alt="" data-testid="blog-cover-preview" />
                <span v-else class="blog-cover-empty">
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>
                  {{ tx('اختيار صورة (16:9)', 'Choose a picture (16:9)') }}
                </span>
              </button>
              <button v-if="previewCover" type="button" class="blog-link-btn" data-testid="blog-cover-remove" @click="removeCover">{{ tx('إزالة الغلاف', 'Remove cover') }}</button>
              <input ref="coverInput" type="file" hidden accept="image/png,image/jpeg,image/webp,image/avif" data-testid="blog-cover-input" @change="pickCover" />
            </div>

            <div class="blog-meta">
              <BilingualField class="loc-field" required="ar" :ar="form.title_ar" :en="form.title_en" :invalid-ar="!!fieldError('title_ar')" :invalid-en="!!fieldError('title_en')" testid="blog-title">
                <template #label="{ lang }"><label class="loc-label" :for="`blog-title-${lang}`">{{ tx('عنوان المقال', 'Title') }} <span class="loc-req">*</span></label></template>
                <template #default="{ lang }">
                  <input v-show="lang === 'ar'" id="blog-title-ar" v-model="form.title_ar" class="loc-input" :class="{ 'is-invalid': fieldError('title_ar') }" dir="rtl" :maxlength="TITLE_MAX + 20" placeholder="مثال: دليلك الكامل لفيتامين د" data-testid="blog-title-ar" />
                  <input v-show="lang === 'en'" id="blog-title-en" v-model="form.title_en" class="loc-input" :class="{ 'is-invalid': fieldError('title_en') }" dir="ltr" :maxlength="TITLE_MAX + 20" placeholder="e.g. Your complete guide to vitamin D" data-testid="blog-title-en" @input="autoSlug" />
                </template>
              </BilingualField>
              <p v-if="fieldError('title_ar')" class="loc-error">{{ fieldError('title_ar') }}</p>
              <p v-if="fieldError('title_en')" class="loc-error">{{ fieldError('title_en') }}</p>

              <div class="loc-row">
                <div class="loc-field">
                  <label class="loc-label" for="blog-slug">{{ tx('رابط المقال (إنجليزي، اختياري)', 'Post address (English, optional)') }}</label>
                  <div class="blog-slug">
                    <span dir="ltr">/blog/</span>
                    <input id="blog-slug" v-model.trim="form.address" class="loc-input" :class="{ 'is-invalid': fieldError('address') }" dir="ltr" placeholder="vitamin-d-guide" data-testid="blog-slug" @input="slugTouched = true" />
                  </div>
                  <p v-if="fieldError('address')" class="loc-error" data-testid="blog-slug-error">{{ fieldError('address') }}</p>
                </div>
                <div class="loc-field">
                  <label class="loc-label" for="blog-date">{{ tx('تاريخ النشر', 'Publish date') }}</label>
                  <input id="blog-date" v-model="form.published_at" class="loc-input" type="date" data-testid="blog-date" />
                  <p v-if="fieldError('published_at')" class="loc-error">{{ fieldError('published_at') }}</p>
                </div>
              </div>

              <div class="loc-row">
                <div class="loc-field">
                  <label class="loc-label" for="blog-category">{{ tx('التصنيف', 'Category') }}</label>
                  <select id="blog-category" v-model="form.blog_category_id" class="loc-select" data-testid="blog-category">
                    <option value="">{{ tx('بدون تصنيف', 'No category') }}</option>
                    <option v-for="item in categories" :key="item.id" :value="String(item.id)">{{ nameOf(item) }}</option>
                  </select>
                </div>
                <div class="loc-field">
                  <label class="loc-label" for="blog-status">{{ tx('الحالة', 'Status') }}</label>
                  <select id="blog-status" v-model="form.status" class="loc-select" data-testid="blog-status">
                    <option v-for="key in BLOG_STATUSES" :key="key" :value="key">{{ statusText(key) }}</option>
                  </select>
                </div>
              </div>

              <label class="loc-switch" data-testid="blog-featured">
                <input v-model="form.is_featured" type="checkbox" />
                <span class="loc-switch-track" aria-hidden="true"></span>
                <span class="loc-switch-text" :class="form.is_featured ? 'is-on' : 'is-off'">{{ tx('مقال مميز', 'Featured post') }}</span>
              </label>
            </div>
          </div>

          <BilingualField class="loc-field" :ar="form.excerpt_ar" :en="form.excerpt_en" :invalid-ar="!!fieldError('excerpt_ar')" :invalid-en="!!fieldError('excerpt_en')" testid="blog-excerpt">
            <template #label="{ lang }"><label class="loc-label" :for="`blog-excerpt-${lang}`">{{ tx('مقتطف قصير (اختياري: يُؤخذ من أول النص إن تُرك فارغًا)', 'Short excerpt (optional: taken from the start of the body when empty)') }}</label></template>
            <template #default="{ lang }">
              <textarea v-show="lang === 'ar'" id="blog-excerpt-ar" v-model="form.excerpt_ar" class="loc-textarea" dir="rtl" rows="2" :maxlength="EXCERPT_MAX" data-testid="blog-excerpt-ar"></textarea>
              <textarea v-show="lang === 'en'" id="blog-excerpt-en" v-model="form.excerpt_en" class="loc-textarea" dir="ltr" rows="2" :maxlength="EXCERPT_MAX" data-testid="blog-excerpt-en"></textarea>
            </template>
          </BilingualField>
          <p v-if="fieldError('excerpt_en')" class="loc-error">{{ fieldError('excerpt_en') }}</p>

          <BilingualField class="loc-field" required="ar" :ar="contentText.ar" :en="contentText.en" :invalid-ar="!!fieldError('content_ar')" testid="blog-content">
            <template #label><span class="loc-label">{{ tx('نص المقال', 'Body') }} <span class="loc-req">*</span></span></template>
            <template #default="{ lang }">
              <BlogContentEditor v-show="lang === 'ar'" v-model="form.content_ar" dir="rtl" :label="tx('نص المقال بالعربي', 'Arabic body')" placeholder="ابدأ الكتابة هنا..." :invalid="!!fieldError('content_ar')" :upload-image="uploadInline" testid="blog-content-ar" @error="onEditorError" />
              <BlogContentEditor v-show="lang === 'en'" v-model="form.content_en" dir="ltr" :label="tx('نص المقال بالإنجليزي', 'English body')" placeholder="Start writing here..." :upload-image="uploadInline" testid="blog-content-en" @error="onEditorError" />
            </template>
          </BilingualField>
          <p v-if="fieldError('content_ar')" class="loc-error" data-testid="blog-content-error">{{ fieldError('content_ar') }}</p>

          <details class="blog-seo" data-testid="blog-seo">
            <summary>{{ tx('إعدادات محركات البحث (اختياري)', 'Search engine settings (optional)') }}</summary>
            <div class="blog-seo-body">
              <template v-for="field in SEO_FIELDS" :key="field.key">
                <BilingualField class="loc-field" :ar="form[`${field.key}_ar`]" :en="form[`${field.key}_en`]" :invalid-ar="!!fieldError(`${field.key}_ar`)" :invalid-en="!!fieldError(`${field.key}_en`)" :testid="`blog-${field.key}`">
                  <template #label="{ lang }"><label class="loc-label" :for="`blog-${field.key}-${lang}`">{{ tx(field.ar, field.en) }}</label></template>
                  <template #default="{ lang }">
                    <input v-show="lang === 'ar'" :id="`blog-${field.key}-ar`" v-model="form[`${field.key}_ar`]" class="loc-input" dir="rtl" :data-testid="`blog-${field.key}-ar`" />
                    <input v-show="lang === 'en'" :id="`blog-${field.key}-en`" v-model="form[`${field.key}_en`]" class="loc-input" dir="ltr" :data-testid="`blog-${field.key}-en`" />
                  </template>
                </BilingualField>
                <p v-if="fieldError(`${field.key}_ar`) || fieldError(`${field.key}_en`)" class="loc-error">{{ fieldError(`${field.key}_ar`) || fieldError(`${field.key}_en`) }}</p>
              </template>
            </div>
          </details>
        </div>
        <div class="loc-dialog-foot">
          <button type="button" class="loc-btn loc-btn-ghost" @click="closeForm">{{ tx('إلغاء', 'Cancel') }}</button>
          <button type="submit" class="loc-btn loc-btn-primary" :disabled="saving" data-testid="blog-submit">{{ saving ? tx('جاري الحفظ...', 'Saving...') : (editing ? tx('حفظ التعديلات', 'Save changes') : tx('حفظ المقال', 'Save post')) }}</button>
        </div>
      </form>
    </EditorPage>

    <div class="alert-toast" :class="[toast.type, { show: toast.show }]" role="status" data-testid="blog-toast">{{ toast.message }}</div>
  </div>
</template>

<script setup>
import EditorPage from '../components/EditorPage.vue';
import BilingualField from '../components/BilingualField.vue';
import BlogContentEditor from '../components/BlogContentEditor.vue';
import { useEditorRoute } from '../composables/useEditorRoute';
import { provideBilingualForm } from '../composables/useBilingualForm';
import { useLocationPage } from '../composables/useLocationPage';
import { useSitePreview } from '../composables/useSitePreview';
import '../assets/locations.css';
import { computed, onMounted, ref } from 'vue';
import blogService, { uploadBlogImage } from '../services/blogService';
import {
  BLOG_STATUSES, EXCERPT_MAX, TITLE_MAX, blogFormFrom, emptyBlogForm, filterPosts, htmlText, slugify, validateBlogForm,
} from '../domain/blog/blogPost';
import { safeObjectUrl, sanitizeAssetUrl, validateAdminImageFile } from '../utils/adminSecurity';

const bilingual = provideBilingualForm();
const { tx, locale, toast, notify, errorText, confirmDelete } = useLocationPage();
const { previewUrl } = useSitePreview();

const posts = ref([]);
const loading = ref(false);
const loadError = ref('');
const query = ref('');
const status = ref('');
const category = ref('');
const categories = ref([]);

const SEO_FIELDS = [
  { key: 'meta_title', ar: 'عنوان البحث', en: 'Meta title' },
  { key: 'meta_description', ar: 'وصف البحث', en: 'Meta description' },
  { key: 'meta_keywords', ar: 'كلمات البحث', en: 'Keywords' },
  { key: 'focus_keyword', ar: 'الكلمة المستهدفة', en: 'Focus keyword' },
];
const STATUS_TEXT = { draft: ['مسودة', 'Draft'], published: ['منشور', 'Published'], scheduled: ['مجدول', 'Scheduled'], archived: ['مؤرشف', 'Archived'] };
const statusText = (key) => tx(...(STATUS_TEXT[key] || STATUS_TEXT.draft));

const lang = computed(() => (locale.value === 'en' ? 'en' : 'ar'));
const titleOf = (post) => (lang.value === 'en' ? post.title_en || post.title_ar : post.title_ar || post.title_en);
const nameOf = (item) => (lang.value === 'en' ? item.name_en || item.name_ar : item.name_ar || item.name_en);
const safeImage = (url) => sanitizeAssetUrl(url, '');
const visiblePosts = computed(() => filterPosts(posts.value, { query: query.value, status: status.value, category: category.value }));
const publishedCount = computed(() => posts.value.filter((post) => post.status === 'published').length);
const siteLink = (post) => (previewUrl.value && post.status === 'published' ? `${previewUrl.value.replace(/\/$/, '')}/blog/${encodeURIComponent(post.slug)}` : '');

const load = async () => {
  loading.value = true;
  loadError.value = '';
  try {
    posts.value = await blogService.list();
  } catch (error) {
    loadError.value = errorText(error);
  } finally {
    loading.value = false;
  }
};
// Posts still open and save without the category list.
const loadCategories = async () => {
  try { categories.value = await blogService.listCategories(); } catch { categories.value = []; }
};
onMounted(() => { load(); loadCategories(); });

// ---- Form
const showForm = ref(false);
const editing = ref(null);
const form = ref(emptyBlogForm());
const errors = ref({});
const formError = ref('');
const saving = ref(false);
const slugTouched = ref(false);
const coverInput = ref(null);
const coverFile = ref(null);
const previewCover = ref('');
const contentText = computed(() => ({ ar: htmlText(form.value.content_ar) || (/<img/i.test(form.value.content_ar) ? 'img' : ''), en: htmlText(form.value.content_en) }));

const REASONS = {
  required: () => tx('هذا الحقل مطلوب', 'This field is required'),
  too_long: () => tx('النص أطول من المسموح', 'Too long'),
  arabic_in_english: () => tx('اكتب هذا الحقل بالإنجليزية فقط (بدون حروف عربية)', 'Use English letters only'),
  invalid: () => tx('حروف صغيرة وأرقام وشرطات فقط، مثل vitamin-d-guide', 'Lower-case letters, digits and dashes only, e.g. vitamin-d-guide'),
  future: () => tx('المقال المجدول يحتاج تاريخًا قادمًا', 'A scheduled post needs a future date'),
};
const fieldError = (field) => (errors.value[field] ? REASONS[errors.value[field]]?.() || '' : '');

const resetFormState = () => {
  errors.value = {}; formError.value = ''; coverFile.value = null; bilingual.reset?.();
  if (coverInput.value) coverInput.value.value = '';
};
const openCreate = () => {
  editing.value = null; form.value = emptyBlogForm(); resetFormState(); slugTouched.value = false;
  previewCover.value = ''; showForm.value = true;
};
const openEdit = async (post) => {
  // The list may leave the bodies out: the form needs the whole post.
  let full = post;
  try { full = await blogService.get(post.id); } catch (error) { notify(errorText(error, tx('تعذر فتح المقال', 'Could not open the post')), 'error'); return; }
  editing.value = full; form.value = blogFormFrom(full); resetFormState(); slugTouched.value = true;
  previewCover.value = safeImage(full.cover_image); showForm.value = true;
};
const closeForm = () => { if (!saving.value) showForm.value = false; };
// The address follows the English title until it is edited by hand.
const autoSlug = () => { if (!slugTouched.value) form.value.address = slugify(form.value.title_en); };

const pickCover = (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  const check = validateAdminImageFile(file);
  if (!check.valid) { notify(check.error, 'error'); event.target.value = ''; return; }
  coverFile.value = file;
  form.value.remove_cover = false;
  previewCover.value = safeObjectUrl(file, previewCover.value);
};
const removeCover = () => {
  previewCover.value = safeObjectUrl(null, previewCover.value);
  coverFile.value = null; form.value.cover_image = ''; form.value.remove_cover = true;
  if (coverInput.value) coverInput.value.value = '';
};
const uploadInline = (file) => uploadBlogImage(file);
const onEditorError = (message) => notify(message || tx('تعذر رفع الصورة', 'Could not upload the picture'), 'error');

useEditorRoute({
  base: '/admin/blog',
  isOpen: showForm,
  editId: () => editing.value?.id,
  openAdd: () => openCreate(),
  openEdit,
  close: () => { showForm.value = false; },
  findItem: async (id) => {
    if (!posts.value.length) await load();
    return posts.value.find((post) => String(post.id) === id) || null;
  },
  notFound: () => notify(tx('المقال غير موجود', 'Post not found'), 'error'),
});

const submit = async () => {
  if (saving.value) return;
  formError.value = '';
  errors.value = validateBlogForm(form.value, { original: editing.value });
  if (Object.keys(errors.value).length) { bilingual.reveal?.(); return; }
  saving.value = true;
  try {
    if (editing.value) {
      await blogService.update(editing.value, form.value, coverFile.value);
      notify(tx('تم حفظ المقال', 'Post saved'));
    } else {
      await blogService.create(form.value, coverFile.value);
      notify(tx('تمت إضافة المقال', 'Post added'));
    }
    showForm.value = false;
    load();
  } catch (error) {
    const errorsFromServer = error.response?.data?.errors;
    formError.value = errorsFromServer
      ? errorText({ response: { data: { message: String(Object.values(errorsFromServer)[0]?.[0] || '') } } })
      : errorText(error, tx('تعذر حفظ المقال', 'Could not save the post'));
  } finally {
    saving.value = false;
  }
};

const pendingId = ref(null);
const togglePublish = async (post) => {
  pendingId.value = post.id;
  const next = post.status === 'published' ? 'draft' : 'published';
  try {
    await blogService.setStatus(post.id, next);
    post.status = next;
    notify(next === 'published' ? tx('تم نشر المقال', 'Post published') : tx('أصبح المقال مسودة', 'Post moved to drafts'));
  } catch (error) {
    notify(errorText(error, tx('تعذر تغيير الحالة', 'Could not change the status')), 'error');
  } finally {
    pendingId.value = null;
  }
};

const remove = async (post) => {
  if (!(await confirmDelete(tx(`سيتم حذف المقال «${titleOf(post)}» نهائيًا.`, `“${titleOf(post)}” will be deleted permanently.`)))) return;
  pendingId.value = post.id;
  try {
    await blogService.remove(post.id);
    posts.value = posts.value.filter((item) => item.id !== post.id);
    notify(tx('تم حذف المقال', 'Post deleted'));
  } catch (error) {
    notify(errorText(error, tx('تعذر حذف المقال', 'Could not delete the post')), 'error');
  } finally {
    pendingId.value = null;
  }
};
</script>

<style scoped>
.blog-thumb { width: 72px; height: 44px; border-radius: 8px; object-fit: cover; background: #f3f4f6; display: inline-flex; align-items: center; justify-content: center; color: var(--text-muted); }
.blog-title-btn { display: block; background: none; border: none; padding: 0; font: inherit; font-weight: 700; color: var(--text-main); cursor: pointer; text-align: start; }
.blog-title-btn:hover { color: var(--primary); text-decoration: underline; }
.blog-date { white-space: nowrap; color: var(--text-muted); font-variant-numeric: tabular-nums; }
.blog-top { display: grid; grid-template-columns: 320px 1fr; gap: 1.25rem; align-items: start; }
.blog-meta { display: flex; flex-direction: column; gap: 0.9rem; min-width: 0; }
.blog-cover { width: 100%; aspect-ratio: 16 / 9; border: 2px dashed var(--border-color, #d1d5db); border-radius: 12px; background: #fafafa; padding: 0; overflow: hidden; cursor: pointer; display: flex; align-items: center; justify-content: center; color: var(--text-muted); font: inherit; }
.blog-cover.has-image { border-style: solid; }
.blog-cover img { width: 100%; height: 100%; object-fit: cover; }
.blog-cover-empty { display: flex; flex-direction: column; align-items: center; gap: 0.45rem; font-size: 0.8rem; font-weight: 600; }
.blog-link-btn { align-self: flex-start; background: none; border: none; padding: 0; color: #b91c1c; font: inherit; font-size: 0.78rem; font-weight: 700; cursor: pointer; }
/* The address is long and the date is short, so the address gets the wider column. */
@media (min-width: 901px) {
  .blog-meta .loc-row { grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr); }
}
/* The address and the date sit on one line: two boxes of the same height, "/blog/" inside the address box. */
.blog-slug, #blog-date { height: 44px; }
.blog-slug { display: flex; direction: ltr; border: 1px solid var(--input-border); border-radius: 9px; background: var(--input-bg); overflow: hidden; transition: border-color 0.15s, box-shadow 0.15s; }
.blog-slug:focus-within { border-color: var(--primary); box-shadow: 0 0 0 3px rgba(102, 0, 51, 0.1); }
.blog-slug:has(.is-invalid) { border-color: #dc2626; }
.blog-slug span { display: flex; align-items: center; padding: 0 0.75rem; border-right: 1px solid var(--input-border); background: rgba(107, 114, 128, 0.08); color: var(--text-muted); font-size: 0.82rem; }
.blog-slug .loc-input { flex: 1; min-width: 0; border: 0; border-radius: 0; background: transparent; box-shadow: none; }
@media (max-width: 1100px) {
  .blog-top { grid-template-columns: 1fr; }
  .blog-cover-field { max-width: 360px; }
}
.blog-seo { border: 1px solid var(--input-border); border-radius: 10px; padding: 0.75rem 1rem; }
.blog-seo summary { cursor: pointer; font-weight: 700; font-size: 0.85rem; }
.blog-seo-body { display: flex; flex-direction: column; gap: 0.9rem; margin-top: 0.9rem; }
</style>
