import tijaraAdminApi from '../infrastructure/api/tijaraAdminApi';
import { readAllPages } from '../utils/pagination';
import { dataFromResponse } from '../domain/catalog/adminCatalog';
import { toOrder, toStatusPayload } from '../domain/orders/adminOrder';

const MAX_PAGES = 50;

export const adminOrderService = {
  // The endpoint is fixed at 20 per page and ignores per_page; OrdersView
  // filters and counts client-side, so collect every page.
  listOrders: async (params = {}) => {
    const items = await readAllPages(tijaraAdminApi.listOrders, params, { maxPages: MAX_PAGES });
    return items.map(toOrder);
  },
  countOrders: (params = {}) => tijaraAdminApi.listOrders(params).then((response) => Number(response.data?.meta?.total) || 0),
  getOrder: (id) => tijaraAdminApi.getOrder(id).then((response) => toOrder(dataFromResponse(response.data))),
  updateStatus: async (order, status, reason = '') => {
    const payload = toStatusPayload(order.status, status, reason, order.rawNotes ?? '', order.paymentMethod ?? '');
    const response = await tijaraAdminApi.updateOrder(order.id, payload);
    return toOrder(dataFromResponse(response.data));
  },
};

export default adminOrderService;
