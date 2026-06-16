import api, { buildUrl } from './api';

export async function getCustomers(page = 1, limit = 10, search = '') {
  console.log('🔵 Servicio Clientes → GET /customers');
  const url = buildUrl('customers', 'customers', { page, limit, search });
  const res = await api.get(url);
  return res.data;
}

export async function getCustomer(id) {
  console.log(`🔵 Servicio Clientes → GET /customers/${id}`);
  const res = await api.get(`/api/customers/customers/${id}`);
  return res.data;
}

export async function createCustomer(data) {
  console.log(`🔵 Servicio Clientes → POST /customers -> ${data.name}`);
  const res = await api.post('/api/customers/customers', data);
  return res.data;
}

export async function updateCustomer(id, data) {
  console.log(`🔵 Servicio Clientes → PUT /customers/${id}`);
  const res = await api.put(`/api/customers/customers/${id}`, data);
  return res.data;
}

export async function deleteCustomer(id) {
  console.log(`🔵 Servicio Clientes → DELETE /customers/${id}`);
  const res = await api.delete(`/api/customers/customers/${id}`);
  return res.data;
}
