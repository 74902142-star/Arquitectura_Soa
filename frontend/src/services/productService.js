import api, { buildUrl } from './api';

export async function getProducts(page = 1, limit = 20, lowStock = false, category = '') {
  console.log(`🔵 Servicio Productos → GET /products (low_stock=${lowStock}, category=${category})`);
  const url = buildUrl('products', 'products', { page, limit, low_stock: lowStock || undefined, category: category || undefined });
  const res = await api.get(url);
  return res.data;
}

export async function getProduct(id) {
  console.log(`🔵 Servicio Productos → GET /products/${id}`);
  const res = await api.get(`/api/products/products/${id}`);
  return res.data;
}

export async function getProductSummary() {
  console.log('🔵 Servicio Productos → GET /products/stats/summary');
  const res = await api.get('/api/products/products/stats/summary');
  return res.data;
}

export async function updateStock(productId, stock, deduct = false) {
  console.log(`🔵 Servicio Productos → PATCH /products/${productId}/stock`);
  const url = `/api/products/products/${productId}/stock${deduct ? '?deduct=true' : ''}`;
  const res = await api.patch(url, { stock });
  return res.data;
}
