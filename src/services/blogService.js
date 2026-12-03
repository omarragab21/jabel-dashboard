// المدونة. TRIAL STORAGE: the posts live in the site settings under "blog_posts" ({ version, posts }) and pictures are
// uploaded with the site-images endpoint, so the blog works on the current backend. When /v1/dashboard/blogs exists
// (contract: docs/blog-api.md), only this file changes: the screen and the website keep the same post shape.
//
// Limits of the trial: every save writes the whole list (two admins saving at the same moment: the last one wins), and
// the public settings endpoint also returns drafts, so a draft is hidden on the website but not secret.
import api from '../config/axios';
import { settingsService } from './settingsService';
import { uploadedImageUrl } from '../domain/legalHero';
import { BLOG_SETTING_KEY, postsFromSetting, toBlogSetting, toStoredPost } from '../domain/blog/blogPost';
import { cleanBlogHtml } from '../domain/blog/blogHtml';

const readAll = async () => {
  const rows = await settingsService.getAdminSettings();
  return postsFromSetting(rows.find((row) => row.key === BLOG_SETTING_KEY)?.value);
};

const writeAll = async (posts) => {
  await api.post('/v1/dashboard/settings/bulk', {
    settings: [{ key: BLOG_SETTING_KEY, group: 'general', value: toBlogSetting(posts), is_active: true }],
  });
};

/** Uploads a picture (cover or a picture inside the text) and returns its URL. */
export const uploadBlogImage = async (file, title = 'blog_image') => {
  const formData = new FormData();
  formData.append('title', title);
  formData.append('image_file', file);
  const response = await api.post('/v1/dashboard/site-images', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
  const url = uploadedImageUrl(response.data);
  if (!url) throw new Error('The image upload returned no URL');
  return url;
};

const coverFrom = async (form, coverFile) => {
  if (coverFile) return uploadBlogImage(coverFile, 'blog_cover');
  return String(form.cover_image || '').trim();
};

/** Saves the list and reads it back: the change must really be on the server. */
const persist = async (posts, check) => {
  await writeAll(posts);
  const stored = await readAll();
  if (!check(stored)) {
    const error = new Error('BLOG_NOT_PERSISTED');
    error.code = 'BLOG_NOT_PERSISTED';
    throw error;
  }
  return stored;
};

export const blogService = {
  list: readAll,

  async create(form, coverFile) {
    const posts = await readAll();
    const post = toStoredPost(form, { posts, clean: cleanBlogHtml, coverImage: await coverFrom(form, coverFile) });
    await persist([post, ...posts], (stored) => stored.some((item) => item.id === post.id));
    return post;
  },

  async update(id, form, coverFile) {
    const posts = await readAll();
    if (!posts.some((item) => item.id === String(id))) throw Object.assign(new Error('BLOG_NOT_FOUND'), { code: 'BLOG_NOT_FOUND' });
    const post = toStoredPost(form, { posts, id: String(id), clean: cleanBlogHtml, coverImage: await coverFrom(form, coverFile) });
    await persist(posts.map((item) => (item.id === post.id ? post : item)), (stored) => stored.find((item) => item.id === post.id)?.updated_at === post.updated_at);
    return post;
  },

  async setStatus(id, status) {
    const posts = await readAll();
    const next = posts.map((item) => (item.id === String(id) ? { ...item, status, updated_at: new Date().toISOString() } : item));
    await persist(next, (stored) => stored.find((item) => item.id === String(id))?.status === status);
  },

  async remove(id) {
    const posts = await readAll();
    await persist(posts.filter((item) => item.id !== String(id)), (stored) => !stored.some((item) => item.id === String(id)));
  },
};

export default blogService;
