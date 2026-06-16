import { useState, useEffect } from 'react';
import { getOrders, getOrder, createOrder, getDailyStats, updateOrderStatus } from '../services/orderService';
import { getCustomers } from '../services/customerService';
import { getProducts } from '../services/productService';
import { getNotifications, sendTestNotification } from '../services/notificationService';

const statusStyles = {
  Delivered: 'bg-emerald-50 text-emerald-700', Shipped: 'bg-amber-50 text-amber-700',
  Paid: 'bg-blue-50 text-blue-700', Pending: 'bg-gray-100 text-gray-600',
};
const statusLabels = { Delivered: 'Entregado', Shipped: 'Enviado', Paid: 'Pagado', Pending: 'Pendiente' };
const statusSteps = ['Pending', 'Paid', 'Shipped', 'Delivered'];
const statusStepLabels = { Pending: 'Pendiente', Paid: 'Pagado', Shipped: 'Enviado', Delivered: 'Entregado' };
const statusIcons = { Pending: 'check', Paid: 'payments', Shipped: 'package_2', Delivered: 'home' };

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [dailyStats, setDailyStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [formData, setFormData] = useState({ customer_id: '', customer_name: '', product_id: '', product_name: '', quantity: 1, unit_price: 0 });

  async function loadOrders() {
    try {
      const [ordRes, notifRes, statsRes, custRes, prodRes] = await Promise.all([
        getOrders(1, 10), getNotifications(1, 10), getDailyStats(7),
        getCustomers(1, 100), getProducts(1, 100),
      ]);
      setOrders(ordRes.orders || []);
      setNotifications(notifRes.notifications || []);
      setDailyStats(statsRes);
      setCustomers(custRes.customers || []);
      setProducts(prodRes.products || []);
    } catch (err) { console.error(err); }
    setLoading(false);
  }

  useEffect(() => { loadOrders(); }, []);

  const viewDetail = async (orderId) => {
    try {
      const detail = await getOrder(orderId);
      setSelectedOrder(detail);
    } catch (err) { console.error(err); }
  };

  const handleCreateOrder = async (e) => {
    e.preventDefault();
    try {
      await createOrder({
        customer_id: parseInt(formData.customer_id),
        customer_name: formData.customer_name,
        shipping_address: 'Direccion por defecto',
        items: [{
          product_id: parseInt(formData.product_id),
          product_name: formData.product_name,
          quantity: parseInt(formData.quantity),
          unit_price: parseFloat(formData.unit_price),
        }],
      });
      setFormData({ customer_id: '', customer_name: '', product_id: '', product_name: '', quantity: 1, unit_price: 0 });
      loadOrders();
    } catch (err) { console.error(err); }
  };

  const handleTestNotification = async () => {
    try {
      await sendTestNotification();
      loadOrders();
    } catch (err) { console.error(err); }
  };

  const currentStepIdx = selectedOrder ? statusSteps.indexOf(selectedOrder.status) : -1;
  const todayVolume = dailyStats.stats?.length > 0 ? dailyStats.stats[dailyStats.stats.length - 1]?.revenue || 0 : 0;
  const fulfilledOrders = orders.filter(o => o.status === 'Delivered').length;
  const fulfillmentRate = orders.length > 0 ? Math.round((fulfilledOrders / orders.length) * 100) : 0;

  return (
    <div className="grid grid-cols-12 gap-5">
      <section className="col-span-12 lg:col-span-4 flex flex-col gap-5">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-[#e8ebf0]">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-[17px] font-semibold text-[#1a1d24]">Crear Nueva Orden</h2>
            <div className="p-2.5 bg-[#eef2ff] rounded-xl">
              <span className="material-symbols-outlined text-[22px] text-[#3b6cf5]">add_shopping_cart</span>
            </div>
          </div>
          <form onSubmit={handleCreateOrder} className="space-y-4">
            <div>
              <label className="block text-[11px] uppercase text-[#6b7280] font-semibold tracking-wider mb-1.5">Cliente</label>
              <select required value={formData.customer_id} onChange={e => {
                const c = customers.find(c => c.id === parseInt(e.target.value));
                setFormData({...formData, customer_id: e.target.value, customer_name: c?.name || ''});
              }} className="w-full bg-[#f4f5f7] border border-transparent rounded-xl text-[14px] py-3 px-4 focus:border-[#3b6cf5] focus:ring-2 focus:ring-[#3b6cf5]/10 outline-none transition-all">
                <option value="">Seleccionar cliente</option>
                {customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] uppercase text-[#6b7280] font-semibold tracking-wider mb-1.5">Producto</label>
              <select required value={formData.product_id} onChange={e => {
                const p = products.find(p => p.id === parseInt(e.target.value));
                setFormData({...formData, product_id: e.target.value, product_name: p?.name || '', unit_price: p?.price || 0});
              }} className="w-full bg-[#f4f5f7] border border-transparent rounded-xl text-[14px] py-3 px-4 focus:border-[#3b6cf5] focus:ring-2 focus:ring-[#3b6cf5]/10 outline-none transition-all">
                <option value="">Seleccionar producto</option>
                {products.map(p => <option key={p.id} value={p.id}>{p.name} (S/ {p.price})</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] uppercase text-[#6b7280] font-semibold tracking-wider mb-1.5">Cantidad</label>
                <input type="number" min="1" value={formData.quantity} onChange={e => setFormData({...formData, quantity: parseInt(e.target.value) || 1})}
                  className="w-full bg-[#f4f5f7] border border-transparent rounded-xl text-[14px] py-3 px-4 focus:border-[#3b6cf5] focus:ring-2 focus:ring-[#3b6cf5]/10 outline-none transition-all" />
              </div>
              <div>
                <label className="block text-[11px] uppercase text-[#6b7280] font-semibold tracking-wider mb-1.5">Precio Unitario</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#9ca3af] text-[14px]">S/</span>
                  <input type="number" step="0.01" value={formData.unit_price} onChange={e => setFormData({...formData, unit_price: parseFloat(e.target.value) || 0})}
                    className="w-full bg-[#f4f5f7] border border-transparent rounded-xl text-[14px] py-3 pl-10 pr-4 focus:border-[#3b6cf5] focus:ring-2 focus:ring-[#3b6cf5]/10 outline-none transition-all" />
                </div>
              </div>
            </div>
            <button type="submit" className="w-full bg-[#3b6cf5] text-white font-semibold py-3 rounded-xl mt-4 hover:bg-[#2d5be0] active:scale-[0.98] transition-all shadow-md shadow-[#3b6cf5]/25 text-[14px]">
              Confirmar Orden
            </button>
          </form>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="bg-white p-4 rounded-2xl border border-[#e8ebf0] shadow-sm">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-2 h-2 rounded-full bg-[#3b6cf5]" />
              <span className="text-[11px] text-[#6b7280] uppercase font-semibold">Volumen Hoy</span>
            </div>
            <p className="text-[20px] font-bold text-[#1a1d24]">S/ {todayVolume.toFixed(2)}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-[#e8ebf0] shadow-sm">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-2 h-2 rounded-full bg-[#22c55e]" />
              <span className="text-[11px] text-[#6b7280] uppercase font-semibold">Cumplidas</span>
            </div>
            <p className="text-[20px] font-bold text-[#1a1d24]">{fulfillmentRate}%</p>
          </div>
        </div>
      </section>

      <section className="col-span-12 lg:col-span-8 flex flex-col gap-5">
        <div className="bg-white rounded-2xl shadow-sm border border-[#e8ebf0] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#e8ebf0] flex justify-between items-center">
            <h2 className="text-[17px] font-semibold text-[#1a1d24]">Ordenes Recientes</h2>
            <button className="text-[#3b6cf5] text-[13px] font-semibold flex items-center gap-1 hover:underline">Ver Todo <span className="material-symbols-outlined text-[18px]">chevron_right</span></button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-[#f8f9fb] text-left">
                  {['ID Orden', 'Cliente', 'Valor', 'Estado', 'Acciones'].map(h => (
                    <th key={h} className="px-6 py-3 text-[11px] uppercase text-[#6b7280] font-semibold tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f2f5]">
                {loading ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      {Array.from({ length: 5 }).map((_, j) => (
                        <td key={j} className="px-6 py-4"><div className="h-4 bg-[#f0f2f5] rounded-lg w-20" /></td>
                      ))}
                    </tr>
                  ))
                ) : orders.length > 0 ? (
                  orders.map(order => (
                    <tr key={order.id} className="hover:bg-[#f8f9fb] transition-colors">
                      <td className="px-6 py-3.5 text-[13px] font-mono text-[#6b7280]">#{order.order_code}</td>
                      <td className="px-6 py-3.5 text-[13px] font-medium text-[#374151]">{order.customer_name}</td>
                      <td className="px-6 py-3.5 text-[13px] font-semibold text-[#1a1d24]">S/ {order.total?.toFixed(2)}</td>
                      <td className="px-6 py-3.5">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold ${statusStyles[order.status] || statusStyles.Pending} uppercase`}>{statusLabels[order.status] || order.status}</span>
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <button onClick={() => viewDetail(order.id)}
                          className="text-[#3b6cf5] hover:bg-[#eef2ff] px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-all border border-[#3b6cf5]/20">Ver Detalle</button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr><td colSpan={5} className="px-6 py-10 text-center text-[#9ca3af] text-[13px]">Sin ordenes aun</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {selectedOrder && (
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-[#e8ebf0]">
            <div className="flex items-center gap-4 mb-6">
              <div className="h-11 w-11 bg-[#eef2ff] rounded-xl flex items-center justify-center">
                <span className="material-symbols-outlined text-[22px] text-[#3b6cf5]">local_shipping</span>
              </div>
              <div className="flex-1">
                <h3 className="text-[15px] font-semibold text-[#1a1d24]">Detalle Orden: #{selectedOrder.order_code}</h3>
                <p className="text-[13px] text-[#6b7280]">Cliente: {selectedOrder.customer_name}</p>
              </div>
              <select value={selectedOrder.status} onChange={async (e) => {
                await updateOrderStatus(selectedOrder.id, e.target.value);
                viewDetail(selectedOrder.id);
                loadOrders();
              }} className="bg-[#f4f5f7] border border-[#e2e5ec] rounded-xl px-3 py-2 text-[13px] font-medium focus:ring-2 focus:ring-[#3b6cf5]/20 outline-none">
                {statusSteps.map(s => <option key={s} value={s}>{statusStepLabels[s]}</option>)}
              </select>
            </div>

            <div className="relative py-6">
              <div className="absolute top-[30px] left-[12%] right-[12%] h-1 bg-[#f0f2f5] rounded-full z-0">
                <div className="h-full bg-[#22c55e] rounded-full transition-all duration-700" style={{ width: `${((currentStepIdx + 1) / statusSteps.length) * 100}%` }} />
              </div>
              <div className="relative z-10 flex justify-between">
                {statusSteps.map((step, i) => {
                  const isActive = i <= currentStepIdx;
                  const isCurrent = i === currentStepIdx;
                  const logEntry = selectedOrder.timeline?.find(t => t.status === step);
                  return (
                    <div key={step} className="flex flex-col items-center gap-2">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${
                        isActive ? 'bg-[#22c55e] text-white shadow-lg shadow-[#22c55e]/30' : 'bg-[#f0f2f5] border-2 border-[#e2e5ec] text-[#9ca3af]'
                      }`}>
                        <span className="material-symbols-outlined text-[18px]">{statusIcons[step]}</span>
                      </div>
                      <div className="text-center">
                        <p className={`text-[12px] font-semibold ${isActive ? 'text-[#1a1d24]' : 'text-[#9ca3af]'}`}>{statusStepLabels[step]}</p>
                        <p className="text-[10px] text-[#9ca3af] mt-0.5">
                          {logEntry ? new Date(logEntry.created_at).toLocaleDateString('es-ES', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : (isCurrent ? 'Actual' : isActive ? 'Listo' : '—')}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        <div className="bg-white rounded-2xl shadow-sm border border-[#e8ebf0] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#e8ebf0] flex justify-between items-center">
            <div>
              <h2 className="text-[17px] font-semibold text-[#1a1d24]">Registro Comunicaciones</h2>
              <p className="text-[13px] text-[#6b7280] mt-0.5">Alertas transaccionales del sistema</p>
            </div>
            <button onClick={handleTestNotification}
              className="flex items-center gap-2 bg-[#eef2ff] text-[#3b6cf5] px-4 py-2.5 rounded-full text-[13px] font-semibold hover:bg-[#dde4ff] transition-all active:scale-95">
              <span className="material-symbols-outlined text-[18px]">send</span>
              Notificacion de Prueba
            </button>
          </div>
          <div className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {notifications.map(n => (
              <div key={n.id} className="bg-[#f8f9fb] p-4 rounded-xl border border-[#e8ebf0] flex gap-3 items-start hover:border-[#3b6cf5]/30 transition-colors">
                <div className="bg-[#eef2ff] p-2 rounded-lg">
                  <span className="material-symbols-outlined text-[20px] text-[#3b6cf5]">{n.type === 'order' ? 'mail' : 'sms'}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-[13px] font-semibold text-[#1a1d24]">{n.subject}</span>
                    <span className="text-[11px] text-[#9ca3af] font-mono">{new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                  <p className="text-[12px] text-[#6b7280] truncate">Para: {n.recipient}</p>
                  <div className="mt-2 flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${n.status === 'sent' ? 'bg-[#22c55e]' : 'bg-[#f59e0b]'}`} />
                    <span className="text-[10px] font-bold uppercase text-[#6b7280]">{n.status === 'sent' ? 'Enviado' : n.status}</span>
                  </div>
                </div>
              </div>
            ))}
            {notifications.length === 0 && !loading && (
              <p className="col-span-3 text-center text-[#9ca3af] py-8 text-[13px]">Sin notificaciones aun</p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
