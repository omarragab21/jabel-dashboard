import tijaraAdminApi from '../infrastructure/api/tijaraAdminApi';
import { readAllPages } from '../utils/pagination';
import { dataFromResponse } from '../domain/catalog/adminCatalog';
import {
  toAdminSlider,
  toAdminSliderPayload,
  toAdminUser,
  toAdminUserPayload,
  toAdminUserUpdatePayload,
} from '../domain/adminManagement';
import { isSuperAdmin } from '../domain/admins/adminAccount';
import { toContactMessage } from '../domain/contacts/contactMessage';
import { toWishlistItems } from '../domain/customers/wishlist';
import { loadWalletPages, toWallet, toTransactionPayload } from '../domain/customers/wallet';

const MAX_PAGES = 50;

const mapResponse = (response, mapper) => {
  const data = dataFromResponse(response?.data);
  return data && typeof data === 'object' && !Array.isArray(data) ? mapper(data) : null;
};

const mapList = async (request, mapper, params = {}) => (await readAllPages(request, params, { maxPages: MAX_PAGES })).map(mapper);

const toAdminReview = (raw = {}) => ({
  ...raw,
  product: raw.product || {},
  customer: raw.customer || raw.user || {},
  is_approved: raw.is_approved === true || raw.is_approved === 1 || raw.is_approved === '1',
});

export const adminManagementService = {
  listUsers: (params = {}) => mapList(tijaraAdminApi.listUsers, toAdminUser, params),
  createUser: (form, image) => tijaraAdminApi.createUser(toAdminUserPayload(form), image).then((response) => mapResponse(response, toAdminUser)),
  updateUser: (id, form, image) => tijaraAdminApi.updateUser(id, toAdminUserUpdatePayload(form), image).then((response) => mapResponse(response, toAdminUser)),
  getUser: (id) => tijaraAdminApi.getUser(id).then((response) => mapResponse(response, toAdminUser)),
  deleteUser: tijaraAdminApi.deleteUser,
  // Every page of the transaction history, so a customer with more than one page keeps all of it.
  getUserWallet: (id) => loadWalletPages((params) => tijaraAdminApi.getUserWallet(id, params).then((response) => dataFromResponse(response?.data)), { maxPages: MAX_PAGES }),
  // Resolves with the saved transaction and the wallet as it is after it.
  createWalletTransaction: (id, form) => tijaraAdminApi.createWalletTransaction(id, toTransactionPayload(form)).then((response) => {
    const data = dataFromResponse(response?.data) || {};
    return { transaction: data.transaction || null, wallet: toWallet(data.wallet) };
  }),
  listUserWishlist: async (id, params = {}) => {
    const rows = await readAllPages((query) => tijaraAdminApi.getUserWishlist(id, query), params, { maxPages: MAX_PAGES });
    return toWishlistItems(rows);
  },
  // `role=admin` returns the admin and super_admin accounts together; customers and role-less accounts are left out.
  listAdmins: (params = {}) => mapList(tijaraAdminApi.listUsers, toAdminUser, { role: 'admin', ...params })
    .then((users) => users.filter((user) => ['admin', 'super_admin'].includes(String(user.role).toLowerCase()))),
  getProfile: () => tijaraAdminApi.getProfile().then((response) => mapResponse(response, toAdminUser)),
  updateProfile: (payload) => tijaraAdminApi.updateProfile(payload),
  /**
   * Sets the signed-in admin's password; the current one is optional. A server that still wants it (422 on
   * `current_password`) is answered through the account's own user record, which only a super admin may edit; any other
   * admin gets the code CURRENT_PASSWORD_REQUIRED and is asked for it.
   */
  changeOwnPassword: async (account, payload) => {
    try {
      await tijaraAdminApi.changePassword(payload);
    } catch (error) {
      const data = error?.response?.data;
      const wantsCurrent = data?.errors?.current_password || /current.password/i.test(String(data?.message || ''));
      if (!wantsCurrent || payload.current_password) throw error;
      if (!isSuperAdmin(account)) throw Object.assign(new Error('CURRENT_PASSWORD_REQUIRED'), { code: 'CURRENT_PASSWORD_REQUIRED' });
      await tijaraAdminApi.updateUser(account.id, toAdminUserUpdatePayload({ ...account, permissions: undefined, password: payload.password }));
    }
  },

  listSliders: (params = {}) => mapList(tijaraAdminApi.listSliders, toAdminSlider, params),
  createSlider: (form, image) => tijaraAdminApi.createSlider(toAdminSliderPayload(form), image).then((response) => mapResponse(response, toAdminSlider)),
  updateSlider: (id, form, image) => tijaraAdminApi.updateSlider(id, toAdminSliderPayload(form), image).then((response) => mapResponse(response, toAdminSlider)),
  getSlider: (id) => tijaraAdminApi.getSlider(id).then((response) => mapResponse(response, toAdminSlider)),
  deleteSlider: tijaraAdminApi.deleteSlider,

  listReviews: (params = {}) => mapList(tijaraAdminApi.listReviews, toAdminReview, params),
  updateReview: (id, payload) => tijaraAdminApi.updateReview(id, payload).then((response) => response.data),
  deleteReview: tijaraAdminApi.deleteReview,

  listContacts: (params = {}) => mapList(tijaraAdminApi.listContacts, toContactMessage, params),
  getContact: (id) => tijaraAdminApi.getContact(id).then((response) => mapResponse(response, toContactMessage)),
  markContactSeen: (id) => tijaraAdminApi.markContactSeen(id).then((response) => mapResponse(response, toContactMessage)),
  deleteContact: tijaraAdminApi.deleteContact,
};

export default adminManagementService;
