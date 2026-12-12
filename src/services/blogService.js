// المدونة: /v1/dashboard/blog-posts and /v1/dashboard/blog-categories.
import tijaraAdminApi from '../infrastructure/api/tijaraAdminApi';
import { toCategory, toPost, toPostPayload } from '../domain/blog/blogPost';
import { cleanBlogHtml } from '../domain/blog/blogHtml';
import { dataFromResponse } from '../domain/catalog/adminCatalog';
import { readAllPages } from '../utils/pagination';

const MAX_PAGES = 50;
const allPages = (request) => readAllPages(request, { per_page: 50 }, { maxPages: MAX_PAGES });

/** Uploads a picture used inside the text and returns its URL. */
export const uploadBlogImage = async (file) => {
  const { data } = await tijaraAdminApi.uploadBlogMedia(file);
  const url = data?.data?.url || data?.url;
  if (!url) throw new Error('The image upload returned no URL');
  return url;
};

export const blogService = {
  list: async () => (await allPages(tijaraAdminApi.listBlogPosts)).map(toPost),
  get: async (id) => toPost(dataFromResponse((await tijaraAdminApi.getBlogPost(id)).data)),
  create: (form, coverFile) => tijaraAdminApi.createBlogPost(toPostPayload(form, { clean: cleanBlogHtml }), coverFile),
  update: (original, form, coverFile) => tijaraAdminApi.updateBlogPost(original.id, toPostPayload(form, { original, clean: cleanBlogHtml }), coverFile),
  setStatus: (id, status) => tijaraAdminApi.setBlogPostStatus(id, { status }),
  remove: (id) => tijaraAdminApi.deleteBlogPost(id),

  listCategories: async () => (await allPages(tijaraAdminApi.listBlogCategories)).map(toCategory),
  createCategory: (payload) => tijaraAdminApi.createBlogCategory(payload),
  updateCategory: (id, payload) => tijaraAdminApi.updateBlogCategory(id, payload),
  removeCategory: (id) => tijaraAdminApi.deleteBlogCategory(id),
};

export default blogService;
