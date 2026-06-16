import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getCustomers } from '../services/customerService';
import { getProducts, getProductSummary } from '../services/productService';
import { getOrders, getDailyStats, getTopSellers } from '../services/orderService';

const DAYS = ['LUN', 'MAR', 'MIE', 'JUE', 'VIE', 'SAB', 'DOM'];
const statusStyles = {
  Completed: 'bg-emerald-50 text-emerald-700', Delivered: 'bg-emerald-50 text-emerald-700',
  Shipped: 'bg-amber-50 text-amber-700', Paid: 'bg-blue-50 text-blue-700',
  Pending: 'bg-gray-100 text-gray-600',
};

export default function Dashboard() {
  const navigate = useNavigate();
  const [kpis, setKpis] = useState({ customers: 0, lowStock: 0, ordersToday: 0, conversion: 0 });
  const [dailyStats, setDailyStats] = useState([]);
  const [topSellers, setTopSellers] = useState([]);
  const [recentOrders, setRecentOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [orderPage, setOrderPage] = useState(1);
  const [orderTotal, setOrderTotal] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    try {
      const [custRes, prodSum, statsRes, sellersRes, ordersRes] = await Promise.all([
        getCustomers(1, 1), getProductSummary(), getDailyStats(7),
        getTopSellers(), getOrders(1, 5),
      ]);
      setKpis({
        customers: custRes.total || 0,
        lowStock: prodSum.low_stock || 0,
        ordersToday: (statsRes.stats || []).slice(-1)[0]?.count || 0,
        conversion: custRes.total > 0 ? Math.round(((statsRes.stats || []).reduce((s, d) => s + d.count, 0) / custRes.total) * 100) : 0,
      });
      setDailyStats(statsRes.stats || []);
      setTopSellers(sellersRes.top_sellers || []);
      setRecentOrders(ordersRes.orders || []);
      setOrderTotal(ordersRes.total || 0);
    } catch (err) { console.error('Dashboard load error:', err); }
    setLoading(false);
  }

  const loadMoreOrders = async () => {
    setLoadingMore(true);
    const nextPage = orderPage + 1;
    try {
      const res = await getOrders(nextPage, 5);
      setRecentOrders(prev => [...prev, ...(res.orders || [])]);
      setOrderPage(nextPage);
      setOrderTotal(res.total || 0);
    } catch (err) { console.error(err); }
    setLoadingMore(false);
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {[
          { label: 'Total Clientes', value: kpis.customers.toLocaleString(), change: '+5.2%', icon: 'group', accent: '#3b6cf5', bg: '#eef2ff', urgent: false, trend: 'trending_up' },
          { label: 'Alertas Stock Bajo', value: String(kpis.lowStock).padStart(2, '0'), change: 'Urgente', icon: 'error', accent: '#ef4444', bg: '#fef2f2', urgent: true },
          { label: 'Ordenes Hoy', value: kpis.ordersToday, change: '+12%', icon: 'shopping_cart', accent: '#22c55e', bg: '#f0fdf4', urgent: false, trend: 'trending_up' },
          { label: 'Tasa Conversion', value: `${kpis.conversion}%`, change: '', icon: 'analytics', accent: '#f59e0b', bg: '#fffbeb', urgent: false },
        ].map((kpi, i) => (
          <div key={i} className="bg-white p-5 rounded-2xl shadow-sm border border-[#e8ebf0] hover:shadow-md transition-shadow duration-200">
            <div className="flex justify-between items-start mb-4">
              <div className="p-2.5 rounded-xl" style={{ backgroundColor: kpi.bg }}>
                <span className="material-symbols-outlined text-[24px]" style={{ color: kpi.accent }}>{kpi.icon}</span>
              </div>
              {kpi.urgent ? (
                <span className="text-[11px] font-bold text-[#ef4444] bg-red-50 px-2 py-0.5 rounded-full">{kpi.change}</span>
              ) : (
                <span className="text-[11px] font-bold text-[#22c55e] bg-emerald-50 px-2 py-0.5 rounded-full flex items-center gap-1">
                  {kpi.trend && <span className="material-symbols-outlined text-[14px]">{kpi.trend}</span>}
                  {kpi.change}
                </span>
              )}
            </div>
            <div>
              <p className="text-[11px] text-[#6b7280] uppercase tracking-wider font-semibold mb-1">{kpi.label}</p>
              <h3 className="text-[28px] font-bold text-[#1a1d24]" style={kpi.urgent ? { color: '#ef4444' } : {}}>{kpi.value}</h3>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 bg-white p-6 rounded-2xl shadow-sm border border-[#e8ebf0]">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h4 className="text-[17px] font-semibold text-[#1a1d24]">Volumen Ventas Diarias</h4>
              <p className="text-[13px] text-[#6b7280] mt-0.5">Frecuencia de ordenes en los ultimos 7 dias</p>
            </div>
            <select className="bg-[#f4f5f7] border-none text-[12px] font-semibold text-[#374151] rounded-lg px-3 py-1.5 focus:ring-2 focus:ring-[#3b6cf5]/20">
              <option>Ultimos 7 Dias</option>
              <option>Ultimos 30 Dias</option>
            </select>
          </div>
          <div className="relative h-56 flex items-end gap-3 px-2">
            {(dailyStats.length > 0 ? dailyStats : Array.from({ length: 7 }, (_, i) => ({ count: Math.floor(Math.random() * 200) + 50, date: DAYS[i] }))).map((day, i) => {
              const count = day.count || 0;
              const maxCount = Math.max(...(dailyStats.length > 0 ? dailyStats.map(d => d.count) : [200]), 1);
              const height = (count / maxCount) * 90;
              return (
                <div key={i} className="flex-1 relative group">
                  <div className="rounded-t-lg transition-all duration-300 cursor-pointer hover:opacity-80"
                    style={{ height: `${Math.max(height, 4)}%`, background: `linear-gradient(180deg, #3b6cf5 0%, #5b8def 100%)` }}>
                    <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-[#1a1d24] text-white px-2.5 py-1 rounded-lg text-[11px] font-medium opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap shadow-lg">
                      {count} ordenes
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex justify-between mt-3 px-2 text-[11px] text-[#6b7280] font-semibold uppercase tracking-wider">
            {DAYS.map(d => <span key={d}>{d}</span>)}
          </div>
        </div>

        <div className="lg:col-span-4 bg-white p-6 rounded-2xl shadow-sm border border-[#e8ebf0]">
          <h4 className="text-[17px] font-semibold text-[#1a1d24] mb-1">Mejores Ventas</h4>
          <p className="text-[13px] text-[#6b7280] mb-6">Rendimiento por categoria</p>
          <div className="space-y-5">
            {(topSellers.length > 0 ? topSellers : []).map((s, i) => {
              const maxUnits = Math.max(...topSellers.map(s => s.total_units), 1);
              const pct = (s.total_units / maxUnits) * 100;
              return (
                <div key={i} className="space-y-2">
                  <div className="flex justify-between text-[13px]">
                    <span className="font-medium text-[#374151]">{s.product_name}</span>
                    <span className="font-bold text-[#1a1d24]">{s.total_units} uds</span>
                  </div>
                  <div className="w-full bg-[#f0f2f5] h-2.5 rounded-full overflow-hidden">
                    <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: `linear-gradient(90deg, #3b6cf5, #5b8def)` }} />
                  </div>
                </div>
              );
            })}
            {topSellers.length === 0 && <p className="text-[#9ca3af] text-[13px] text-center py-4">Sin datos de ventas aun</p>}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-[#e8ebf0] overflow-hidden">
        <div className="px-6 py-4 flex justify-between items-center border-b border-[#e8ebf0]">
          <h4 className="text-[17px] font-semibold text-[#1a1d24]">Ultimas Ordenes</h4>
          <button onClick={() => navigate('/orders')} className="text-[#3b6cf5] text-[13px] font-semibold hover:underline">Ver Todas</button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-[#f8f9fb]">
                {['Cliente', 'Producto', 'Total', 'Estado', 'Accion'].map(h => (
                  <th key={h} className="px-6 py-3 text-[11px] text-[#6b7280] uppercase tracking-wider font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0f2f5]">
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    {Array.from({ length: 5 }).map((_, j) => (
                      <td key={j} className="px-6 py-4"><div className="h-4 bg-[#f0f2f5] rounded-lg w-24" /></td>
                    ))}
                  </tr>
                ))
              ) : recentOrders.length > 0 ? (
                recentOrders.map(order => (
                  <tr key={order.id} className="hover:bg-[#f8f9fb] transition-colors">
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-[#eef2ff] flex items-center justify-center font-bold text-[#3b6cf5] text-[12px]">
                          {(order.customer_name || '??').split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)}
                        </div>
                        <span className="text-[13px] font-medium text-[#374151]">{order.customer_name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-3.5 text-[13px] text-[#6b7280]">Orden #{order.order_code}</td>
                    <td className="px-6 py-3.5 text-[13px] font-semibold text-[#1a1d24]">S/ {order.total?.toFixed(2)}</td>
                    <td className="px-6 py-3.5">
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${statusStyles[order.status] || statusStyles.Pending}`}>{order.status}</span>
                    </td>
                    <td className="px-6 py-3.5">
                      <button className="material-symbols-outlined text-[20px] text-[#9ca3af] hover:text-[#3b6cf5] transition-colors">more_vert</button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan={5} className="px-6 py-10 text-center text-[#9ca3af] text-[13px]">Sin ordenes aun</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {recentOrders.length < orderTotal && (
          <div className="px-6 py-3.5 border-t border-[#e8ebf0] text-center">
            <button onClick={loadMoreOrders} disabled={loadingMore}
              className="text-[#3b6cf5] text-[13px] font-semibold hover:bg-[#eef2ff] px-5 py-2 rounded-xl transition-all disabled:opacity-50 inline-flex items-center gap-1">
              {loadingMore ? (
                <span className="w-4 h-4 border-2 border-[#3b6cf5]/30 border-t-[#3b6cf5] rounded-full animate-spin" />
              ) : (
                <span className="material-symbols-outlined text-[18px]">expand_more</span>
              )}
              {loadingMore ? 'Cargando...' : `Ver mas (${orderTotal - recentOrders.length} restantes)`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
