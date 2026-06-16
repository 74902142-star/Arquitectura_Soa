import api, { buildUrl } from './api';

export async function getNotifications(page = 1, limit = 20) {
  console.log('🔵 Servicio Notificaciones → GET /notifications');
  const url = buildUrl('notifications', 'notifications', { page, limit });
  const res = await api.get(url);
  return res.data;
}

export async function createNotification(data) {
  console.log(`🔵 Servicio Notificaciones → POST /notifications -> ${data.subject}`);
  const res = await api.post('/api/notifications/notifications', data);
  return res.data;
}

export async function sendTestNotification() {
  console.log('🔵 Servicio Notificaciones → POST /notifications/test');
  const res = await api.post('/api/notifications/notifications/test');
  return res.data;
}
