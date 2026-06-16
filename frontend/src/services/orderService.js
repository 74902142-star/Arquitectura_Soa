import api, { buildUrl } from './api';

export async function getOrders(page = 1, limit = 10, params = {}) {
  console.log('🔵 Servicio Órdenes → GET /orders');
  const url = buildUrl('orders', 'orders', { page, limit, ...params });
  const res = await api.get(url);
  return res.data;
}

export async function getOrder(id) {
  console.log(`🔵 Servicio Órdenes → GET /orders/${id}`);
  const res = await api.get(`/api/orders/orders/${id}`);
  return res.data;
}

export async function createOrder(data) {
  console.log(`🔵 Servicio Órdenes → POST /orders (customer=${data.customer_id})`);
  const res = await api.post('/api/orders/orders', data);
  return res.data;
}

export async function getDailyStats(days = 7) {
  console.log('🔵 Servicio Órdenes → GET /orders/daily-stats');
  const res = await api.get(`/api/orders/orders/daily-stats?days=${days}`);
  return res.data;
}

export async function getTopSellers() {
  console.log('🔵 Servicio Órdenes → GET /orders/top-sellers');
  const res = await api.get('/api/orders/orders/top-sellers');
  return res.data;
}

export async function updateOrderStatus(id, status) {
  console.log(`🔵 Servicio Órdenes → PUT /orders/${id}/status -> ${status}`);
  const res = await api.put(`/api/orders/orders/${id}/status`, { status });
  return res.data;
}
