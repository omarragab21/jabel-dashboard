// المدونة (blog): posts (/v1/dashboard/blog-posts) and their categories (/v1/dashboard/blog-categories). A post has a
// title, an excerpt and an HTML body per language, a cover, a status, a category and its search-engine texts.
// The body written here is the post's `formatted_body_*`. A post can also carry content blocks made elsewhere; the
// dashboard never sends `blocks`, so the API keeps them as they are.

import { ownEnglish } from '../../utils/englishFallback.js';

export const BLOG_STATUSES = ['draft', 'published', 'scheduled', 'archived'];
export const TITLE_MAX = 255;
export const EXCERPT_MAX = 1000;
export const META_TITLE_MAX = 255;
export const META_DESCRIPTION_MAX = 500;

const str = (value) => (typeof value === 'string' ? value : '');
const trimmed = (value) => str(value).trim();
const ARABIC_LETTERS = /[؀-ۿ]/;
const isOn = (value) => value === true || value === 1 || value === '1';

/** The visible text of an HTML string (tags dropped, entities for spaces / & / < / > read, spaces collapsed). */
export const htmlText = (html) => str(html)
  .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
  .replace(/<br\s*\/?>|<\/(p|h[1-6]|li|blockquote|figcaption|div)>/gi, ' ')
  .replace(/<[^>]*>/g, '')
  .replace(/&nbsp;/g, ' ')
  .replace(/&amp;/g, '&')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"')
  .replace(/&#39;/g, "'")
  .replace(/\s+/g, ' ')
  .trim();

/** Does the HTML hold anything a reader would see (text or a picture)? An editor left with "<p><br></p>" does not. */
export const hasContent = (html) => Boolean(htmlText(html)) || /<img\b[^>]*\bsrc=["']?[^"'\s>]+/i.test(str(html));

/** The first `max` characters of the text, cut at a word, with "…" when cut. */
export const excerptFrom = (html, max = 180) => {
  const text = htmlText(html);
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const space = cut.lastIndexOf(' ');
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).trim()}…`;
};

/** "Vitamin D: the guide!" -> "vitamin-d-the-guide"; Arabic letters are kept ("فيتامين-د"). */
export const slugify = (text) => str(text)
  .toLowerCase()
  .normalize('NFKD')
  .replace(/[̀-ًͯ-ٰٟ]/g, '') // accents and Arabic diacritics
  .replace(/[^a-z0-9؀-ۿ]+/g, '-')
  .replace(/^-+|-+$/g, '')
  .slice(0, 80)
  .replace(/-+$/g, '');

export const isValidSlug = (slug) => /^[a-z0-9؀-ۿ]+(?:-[a-z0-9؀-ۿ]+)*$/.test(str(slug));

const day = (value) => (/^\d{4}-\d{2}-\d{2}/.test(str(value)) ? value.slice(0, 10) : '');
const today = () => new Date().toISOString().slice(0, 10);

const LANGS = ['ar', 'en'];
const TEXT_FIELDS = ['title', 'slug', 'excerpt', 'formatted_body', 'meta_title', 'meta_description', 'meta_keywords', 'focus_keyword'];

/** A post from the API, with `<field>_ar` / `<field>_en` for every text it has in two languages. */
export const toPost = (raw = {}) => {
  const translations = raw.translations || {};
  const post = {
    id: raw.id,
    status: BLOG_STATUSES.includes(raw.status) ? raw.status : 'draft',
    published_at: day(raw.published_at),
    cover_image: str(raw.featured_image_url),
    is_featured: isOn(raw.is_featured),
    category_id: raw.category?.id ?? raw.blog_category_id ?? null,
    category: raw.category ? toCategory(raw.category) : null,
    slug: str(raw.slug),
    views_count: Number(raw.views_count) || 0,
  };
  LANGS.forEach((lang) => TEXT_FIELDS.forEach((field) => {
    post[`${field}_${lang}`] = str(translations[lang]?.[field]);
  }));
  // A payload without translations still shows its title.
  if (!post.title_ar && !post.title_en) post.title_ar = str(raw.title);
  return post;
};

export function toCategory(raw = {}) {
  const translations = raw.translations || {};
  return {
    id: raw.id,
    name_ar: str(translations.ar?.name) || str(raw.name),
    name_en: str(translations.en?.name) || str(raw.name),
    description_ar: str(translations.ar?.description),
    description_en: str(translations.en?.description),
    slug: str(raw.slug),
    sort_order: Number(raw.sort_order) || 0,
    is_active: raw.is_active === undefined ? true : isOn(raw.is_active),
    posts_count: Number(raw.posts_count) || 0,
  };
}

export const emptyBlogForm = () => ({
  // The English address of the post (`slug_en`).
  address: '', status: 'draft', published_at: today(), cover_image: '', remove_cover: false,
  blog_category_id: '', is_featured: false,
  title_ar: '', title_en: '', excerpt_ar: '', excerpt_en: '', content_ar: '', content_en: '',
  meta_title_ar: '', meta_title_en: '', meta_description_ar: '', meta_description_en: '',
  meta_keywords_ar: '', meta_keywords_en: '', focus_keyword_ar: '', focus_keyword_en: '',
});

export const blogFormFrom = (post) => {
  const form = emptyBlogForm();
  Object.keys(form).forEach((key) => { if (typeof post[key] === 'string') form[key] = post[key]; });
  return {
    ...form,
    title_en: ownEnglish(form.title_en, form.title_ar),
    address: post.slug_en,
    status: post.status,
    published_at: post.published_at,
    cover_image: post.cover_image,
    blog_category_id: post.category_id ? String(post.category_id) : '',
    is_featured: post.is_featured,
    content_ar: post.formatted_body_ar,
    content_en: post.formatted_body_en,
  };
};

/**
 * Field errors as codes (the page turns them into sentences). English is optional; the Arabic title and body are required (the body
 * unless the post already has no body of its own (it is made of content blocks).
 */
export const validateBlogForm = (form = {}, { original = null } = {}) => {
  const errors = {};
  const titleAr = trimmed(form.title_ar);
  const titleEn = trimmed(form.title_en);
  if (!titleAr) errors.title_ar = 'required';
  else if (titleAr.length > TITLE_MAX) errors.title_ar = 'too_long';
  if (titleEn.length > TITLE_MAX) errors.title_en = 'too_long';
  else if (ARABIC_LETTERS.test(titleEn)) errors.title_en = 'arabic_in_english';
  if (trimmed(form.excerpt_ar).length > EXCERPT_MAX) errors.excerpt_ar = 'too_long';
  if (trimmed(form.excerpt_en).length > EXCERPT_MAX) errors.excerpt_en = 'too_long';
  else if (ARABIC_LETTERS.test(str(form.excerpt_en))) errors.excerpt_en = 'arabic_in_english';
  const madeOfBlocks = original && !hasContent(original.formatted_body_ar);
  if (!hasContent(form.content_ar) && !madeOfBlocks) errors.content_ar = 'required';
  const address = trimmed(form.address);
  if (address && !isValidSlug(address)) errors.address = 'invalid';
  if (!BLOG_STATUSES.includes(form.status)) errors.status = 'required';
  if (form.status === 'scheduled' && !(form.published_at > today())) errors.published_at = 'future';
  LANGS.forEach((lang) => {
    if (trimmed(form[`meta_title_${lang}`]).length > META_TITLE_MAX) errors[`meta_title_${lang}`] = 'too_long';
    if (trimmed(form[`meta_description_${lang}`]).length > META_DESCRIPTION_MAX) errors[`meta_description_${lang}`] = 'too_long';
  });
  return errors;
};

/**
 * The request fields. `clean` is the HTML cleaner. A null empties a field (see the API layer). On an edit, the body,
 * the address and the date are sent only when they changed, so saving never rewrites what the admin did not touch.
 */
export const toPostPayload = (form, { original = null, clean = (html) => html } = {}) => {
  const payload = {
    status: form.status,
    is_featured: Boolean(form.is_featured),
    blog_category_id: form.blog_category_id ? Number(form.blog_category_id) : null,
    title_ar: trimmed(form.title_ar),
    title_en: trimmed(form.title_en),
  };
  ['excerpt', 'meta_title', 'meta_description', 'meta_keywords', 'focus_keyword'].forEach((field) => LANGS.forEach((lang) => {
    payload[`${field}_${lang}`] = trimmed(form[`${field}_${lang}`]) || null;
  }));
  LANGS.forEach((lang) => {
    const body = str(form[`content_${lang}`]);
    if (original && body === original[`formatted_body_${lang}`]) return;
    payload[`formatted_body_${lang}`] = hasContent(body) ? clean(body) : null;
    // An empty excerpt is taken from the start of the body.
    if (!payload[`excerpt_${lang}`] && hasContent(body)) payload[`excerpt_${lang}`] = excerptFrom(body);
  });
  const address = trimmed(form.address);
  if (address && address !== original?.slug_en) payload.slug_en = address;
  if (form.published_at && form.published_at !== original?.published_at) payload.published_at = `${form.published_at} 00:00:00`;
  if (original && form.remove_cover) payload.remove_featured_image = true;
  return payload;
};

/** Search (title, excerpt, address), status and category filter for the list. */
export const filterPosts = (posts, { query = '', status = '', category = '' } = {}) => {
  const q = trimmed(query).toLowerCase();
  return posts.filter((post) => (!status || post.status === status)
    && (!category || String(post.category_id) === String(category))
    && (!q || [post.title_ar, post.title_en, post.excerpt_ar, post.excerpt_en, post.slug].some((field) => str(field).toLowerCase().includes(q))));
};

export const emptyCategoryForm = () => ({ name_ar: '', name_en: '', description_ar: '', description_en: '', sort_order: 0, is_active: true });

export const validateCategoryForm = (form = {}) => {
  const errors = {};
  if (!trimmed(form.name_ar)) errors.name_ar = 'required';
  if (ARABIC_LETTERS.test(str(form.name_en))) errors.name_en = 'arabic_in_english';
  return errors;
};

export const toCategoryPayload = (form) => ({
  name_ar: trimmed(form.name_ar),
  name_en: trimmed(form.name_en),
  description_ar: trimmed(form.description_ar) || null,
  description_en: trimmed(form.description_en) || null,
  sort_order: Math.max(0, Math.floor(Number(form.sort_order) || 0)),
  is_active: Boolean(form.is_active),
});
