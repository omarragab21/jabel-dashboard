// المدونة (blog): one post = a cover image, a title and an excerpt in Arabic and English, and the body as an HTML
// string per language (content_ar / content_en) written in the dashboard's editor (text, headings, lists, links and
// images). The website renders that HTML as it is, after cleaning it again (see blogHtml.js).
//
// TRIAL STORAGE: until the backend ships /v1/dashboard/blogs (contract: docs/blog-api.md), the posts are stored in the
// site settings under the key "blog_posts" as { version: 1, posts: [post, ...] }, like the legal pages.
//
// A stored post:
//   { id, slug, status: 'published' | 'draft', published_at: 'YYYY-MM-DD', updated_at: ISO date, cover_image: URL,
//     title_ar, title_en, excerpt_ar, excerpt_en, content_ar: '<p>…</p>', content_en: '<p>…</p>' }

export const BLOG_SETTING_KEY = 'blog_posts';
export const BLOG_STATUSES = ['published', 'draft'];
export const TITLE_MAX = 150;
export const EXCERPT_MAX = 300;
// One post's HTML (both languages). Images are links to uploaded files, never base64, so this is plenty of text.
export const CONTENT_MAX = 100000;

const str = (value) => (typeof value === 'string' ? value : '');
const ARABIC_LETTERS = /[؀-ۿ]/;

const asObject = (value) => {
  if (typeof value === 'string') {
    try { return JSON.parse(value); } catch { return {}; }
  }
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
};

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

/** Minutes to read (200 words a minute), at least 1. */
export const readingMinutes = (html) => Math.max(1, Math.round(htmlText(html).split(' ').filter(Boolean).length / 200));

/** "Vitamin D: the guide!" -> "vitamin-d-the-guide"; Arabic letters are kept ("فيتامين-د"). */
export const slugify = (text) => str(text)
  .toLowerCase()
  .normalize('NFKD')
  .replace(/[̀-ًͯ-ٰٟ]/g, '') // accents and Arabic diacritics
  .replace(/[^a-z0-9؀-ۿ]+/g, '-')
  .replace(/^-+|-+$/g, '')
  .slice(0, 80)
  .replace(/-+$/g, '');

export const isValidSlug = (slug) => /^[a-z0-9؀-ۿ]+(?:-[a-z0-9؀-ۿ]+)*$/.test(str(slug));

/** `slug`, or `slug-2`, `slug-3` … so that no other post (other than `ownId`) has it. */
export const uniqueSlug = (slug, posts = [], ownId = null) => {
  const taken = new Set(posts.filter((post) => String(post.id) !== String(ownId)).map((post) => post.slug));
  if (!taken.has(slug)) return slug;
  let n = 2;
  while (taken.has(`${slug}-${n}`)) n += 1;
  return `${slug}-${n}`;
};

const today = () => new Date().toISOString().slice(0, 10);
const newId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** A post read from storage (or from the future API), with every field present and of the right type. */
export const normalizePost = (raw) => {
  const post = asObject(raw);
  return {
    id: post.id === undefined || post.id === null || post.id === '' ? '' : String(post.id),
    slug: str(post.slug).trim(),
    status: post.status === 'draft' ? 'draft' : 'published',
    published_at: /^\d{4}-\d{2}-\d{2}/.test(str(post.published_at)) ? post.published_at.slice(0, 10) : '',
    updated_at: str(post.updated_at),
    cover_image: str(post.cover_image || post.cover_image_url).trim(),
    title_ar: str(post.title_ar).trim(),
    title_en: str(post.title_en).trim(),
    excerpt_ar: str(post.excerpt_ar).trim(),
    excerpt_en: str(post.excerpt_en).trim(),
    content_ar: str(post.content_ar),
    content_en: str(post.content_en),
  };
};

/** The posts out of the stored setting value, newest first. Rows without an id or a slug are dropped. */
export const postsFromSetting = (value) => {
  const data = asObject(value);
  return (Array.isArray(data.posts) ? data.posts : [])
    .map(normalizePost)
    .filter((post) => post.id && post.slug)
    .sort((a, b) => (b.published_at || '').localeCompare(a.published_at || '') || b.updated_at.localeCompare(a.updated_at));
};

/** What gets stored for the whole blog. */
export const toBlogSetting = (posts) => ({ version: 1, posts: posts.map(normalizePost) });

export const emptyBlogForm = () => ({
  slug: '', status: 'draft', published_at: today(), cover_image: '',
  title_ar: '', title_en: '', excerpt_ar: '', excerpt_en: '', content_ar: '', content_en: '',
});

export const blogFormFrom = (post) => ({ ...emptyBlogForm(), ...normalizePost(post) });

/**
 * Field errors as codes (the page turns them into sentences). `posts` lets the slug be checked for duplicates.
 * Both titles and the Arabic body are required; the English body is optional (the website then shows the Arabic one).
 */
export const validateBlogForm = (form = {}, { posts = [], ownId = null } = {}) => {
  const errors = {};
  const titleAr = str(form.title_ar).trim();
  const titleEn = str(form.title_en).trim();
  if (!titleAr) errors.title_ar = 'required';
  else if (titleAr.length > TITLE_MAX) errors.title_ar = 'too_long';
  if (!titleEn) errors.title_en = 'required';
  else if (titleEn.length > TITLE_MAX) errors.title_en = 'too_long';
  else if (ARABIC_LETTERS.test(titleEn)) errors.title_en = 'arabic_in_english';
  if (str(form.excerpt_ar).trim().length > EXCERPT_MAX) errors.excerpt_ar = 'too_long';
  if (str(form.excerpt_en).trim().length > EXCERPT_MAX) errors.excerpt_en = 'too_long';
  else if (ARABIC_LETTERS.test(str(form.excerpt_en))) errors.excerpt_en = 'arabic_in_english';
  if (!hasContent(form.content_ar)) errors.content_ar = 'required';
  if (str(form.content_ar).length + str(form.content_en).length > CONTENT_MAX) errors.content_ar = 'too_long';
  const slug = str(form.slug).trim();
  if (slug) {
    if (!isValidSlug(slug)) errors.slug = 'invalid';
    else if (uniqueSlug(slug, posts, ownId) !== slug) errors.slug = 'taken';
  }
  if (!BLOG_STATUSES.includes(form.status)) errors.status = 'required';
  if (form.published_at && !/^\d{4}-\d{2}-\d{2}$/.test(form.published_at)) errors.published_at = 'invalid';
  return errors;
};

/**
 * The post to store from the form. `clean` is the HTML cleaner (the browser one in the app); the excerpt is taken
 * from the body when it is left empty, and the slug from the English title.
 */
export const toStoredPost = (form, { posts = [], id = null, clean = (html) => html, coverImage } = {}) => {
  const contentAr = clean(str(form.content_ar));
  const contentEn = hasContent(form.content_en) ? clean(str(form.content_en)) : '';
  const base = slugify(str(form.slug).trim() || form.title_en || form.title_ar) || 'post';
  return normalizePost({
    id: id || newId(),
    slug: uniqueSlug(base, posts, id),
    status: form.status,
    published_at: form.published_at || today(),
    updated_at: new Date().toISOString(),
    cover_image: coverImage ?? str(form.cover_image).trim(),
    title_ar: form.title_ar,
    title_en: form.title_en,
    excerpt_ar: str(form.excerpt_ar).trim() || excerptFrom(contentAr),
    excerpt_en: str(form.excerpt_en).trim() || (contentEn ? excerptFrom(contentEn) : ''),
    content_ar: contentAr,
    content_en: contentEn,
  });
};

/** Search (title, excerpt, slug) and status filter for the list. */
export const filterPosts = (posts, { query = '', status = '' } = {}) => {
  const q = str(query).trim().toLowerCase();
  return posts.filter((post) => (!status || post.status === status)
    && (!q || [post.title_ar, post.title_en, post.excerpt_ar, post.excerpt_en, post.slug].some((field) => field.toLowerCase().includes(q))));
};
