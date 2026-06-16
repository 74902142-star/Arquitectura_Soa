import { useState, useEffect } from 'react';
import { getProducts, getProductSummary, updateStock, getProduct } from '../services/productService';

function getStockBadge(stock) {
  if (stock >= 20) return { label: `En Stock: ${stock}`, cls: 'bg-emerald-50 text-emerald-700 border border-emerald-200' };
  if (stock > 0 && stock < 20) return { label: `Stock Bajo: ${stock}`, cls: 'bg-amber-50 text-amber-700 border border-amber-200' };
  return { label: 'Sin Stock', cls: 'bg-[#ef4444] text-white stock-pulse-low' };
}

export default function Products() {
  const [products, setProducts] = useState([]);
  const [summary, setSummary] = useState({ total: 0, in_stock: 0, low_stock: 0, out_of_stock: 0 });
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [stockVal, setStockVal] = useState(0);
  const [updateLoading, setUpdateLoading] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState('');

  const categories = [...new Set(products.filter(p => p.category).map(p => p.category))];

  async function load() {
    setLoading(true);
    try {
      const [prodRes, sumRes] = await Promise.all([getProducts(1, 50, false, categoryFilter), getProductSummary()]);
      setProducts(prodRes.products || []);
      setSummary(sumRes);
    } catch (err) { console.error(err); }
    setLoading(false);
  }

  useEffect(() => { load(); }, [categoryFilter]);

  const openStockModal = async (product) => {
    try {
      const full = await getProduct(product.id);
      setModal(full);
      setStockVal(full.stock);
    } catch { setModal(product); setStockVal(product.stock); }
  };

  const handleUpdateStock = async () => {
    if (!modal) return;
    setUpdateLoading(true);
    try {
      await updateStock(modal.id, stockVal);
      setModal(null);
      load();
    } catch (err) { console.error(err); }
    setUpdateLoading(false);
  };

  return (
    <div>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Total Productos', value: summary.total, accent: '#3b6cf5', bg: '#eef2ff' },
          { label: 'En Stock', value: summary.in_stock, accent: '#22c55e', bg: '#f0fdf4' },
          { label: 'Stock Bajo', value: summary.low_stock, accent: '#f59e0b', bg: '#fffbeb' },
          { label: 'Sin Stock', value: summary.out_of_stock, accent: '#ef4444', bg: '#fef2f2' },
        ].map((s, i) => (
          <div key={i} className="bg-white p-5 rounded-2xl border border-[#e8ebf0] shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: s.bg }}>
                <span className="text-[20px] font-bold" style={{ color: s.accent }}>{s.value}</span>
              </div>
            </div>
            <p className="text-[11px] text-[#6b7280] uppercase tracking-wider font-semibold">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-3">
          <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}
            className="bg-white border border-[#e2e5ec] rounded-xl px-4 py-2.5 text-[13px] font-medium text-[#374151] focus:ring-2 focus:ring-[#3b6cf5]/20 outline-none">
            <option value="">Todas las categorias</option>
            {categories.map(cat => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
          {categoryFilter && (
            <button onClick={() => setCategoryFilter('')}
              className="text-[12px] text-[#6b7280] hover:text-[#ef4444] flex items-center gap-1 px-3 py-1.5 rounded-lg hover:bg-red-50 transition-colors">
              <span className="material-symbols-outlined text-[16px]">close</span>Limpiar
            </button>
          )}
        </div>
        <span className="text-[13px] text-[#6b7280]">{products.length} producto{products.length !== 1 ? 's' : ''}</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-5">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-white border border-[#e8ebf0] rounded-2xl overflow-hidden animate-pulse">
              <div className="h-48 bg-[#f0f2f5]" />
              <div className="p-5 space-y-3">
                <div className="h-3 bg-[#f0f2f5] rounded-lg w-20" />
                <div className="h-5 bg-[#f0f2f5] rounded-lg w-3/4" />
                <div className="h-4 bg-[#f0f2f5] rounded-lg w-1/2" />
              </div>
            </div>
          ))
        ) : (
          products.map(product => {
            const badge = getStockBadge(product.stock);
            return (
              <div key={product.id} className="group bg-white border border-[#e8ebf0] rounded-2xl overflow-hidden hover:shadow-lg transition-all duration-300 flex flex-col">
                <div className="relative h-48 w-full overflow-hidden bg-[#f4f5f7]">
                  {product.image_url ? (
                    <img src={product.image_url} alt={product.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <span className="material-symbols-outlined text-[#d1d5db] text-[48px]">inventory_2</span>
                    </div>
                  )}
                  <div className={`absolute top-3 right-3 px-3 py-1 rounded-full text-[11px] font-bold backdrop-blur-md ${badge.cls}`}>
                    {badge.label}
                  </div>
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <p className="text-[11px] text-[#9ca3af] mb-1 font-mono">SKU: {product.sku || `PROD-${product.id}`}</p>
                      <h4 className="text-[15px] font-semibold text-[#1a1d24] leading-tight">{product.name}</h4>
                    </div>
                    <span className="text-[17px] font-bold text-[#3b6cf5]">S/ {product.price?.toFixed(2)}</span>
                  </div>
                  <div className="mt-auto pt-4 flex gap-2">
                    <button onClick={() => openStockModal(product)}
                      className="flex-1 py-2.5 bg-[#3b6cf5] text-white rounded-xl font-semibold text-[13px] hover:bg-[#2d5be0] transition-colors shadow-sm shadow-[#3b6cf5]/25">Actualizar Stock</button>
                    <button className="p-2.5 border border-[#e2e5ec] rounded-xl hover:bg-[#f4f5f7] transition-colors">
                      <span className="material-symbols-outlined text-[18px] text-[#9ca3af]">more_vert</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setModal(null)} />
          <div className="relative bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-[#e8ebf0] flex justify-between items-center">
              <h3 className="text-[17px] font-semibold text-[#1a1d24]">Actualizar Inventario</h3>
              <button onClick={() => setModal(null)} className="text-[#9ca3af] hover:text-[#374151] transition-colors">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <div className="p-6">
              <div className="mb-5">
                <p className="text-[14px] font-semibold text-[#1a1d24]">{modal.name}</p>
                <p className="text-[12px] text-[#9ca3af] font-mono mt-0.5">SKU: {modal.sku || `PROD-${modal.id}`}</p>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="text-[12px] text-[#6b7280] font-semibold mb-2 block">Nivel Stock Actual</label>
                  <div className="flex items-center gap-4">
                    <button onClick={() => setStockVal(v => Math.max(0, v - 1))}
                      className="w-12 h-12 rounded-xl bg-[#f4f5f7] flex items-center justify-center hover:bg-[#e8ebf0] transition-colors active:scale-95">
                      <span className="material-symbols-outlined text-[20px]">remove</span>
                    </button>
                    <input type="number" value={stockVal} onChange={e => setStockVal(parseInt(e.target.value) || 0)}
                      className="flex-1 text-center font-mono text-[20px] font-bold border border-[#e2e5ec] rounded-xl py-2.5 focus:border-[#3b6cf5] focus:ring-2 focus:ring-[#3b6cf5]/10 outline-none" />
                    <button onClick={() => setStockVal(v => v + 1)}
                      className="w-12 h-12 rounded-xl bg-[#f4f5f7] flex items-center justify-center hover:bg-[#e8ebf0] transition-colors active:scale-95">
                      <span className="material-symbols-outlined text-[20px]">add</span>
                    </button>
                  </div>
                </div>
              </div>
              <div className="mt-8 flex gap-3">
                <button onClick={() => setModal(null)}
                  className="flex-1 py-3 px-4 rounded-xl border border-[#e2e5ec] font-semibold text-[#374151] hover:bg-[#f4f5f7] transition-colors text-[14px]">Cancelar</button>
                <button onClick={handleUpdateStock} disabled={updateLoading}
                  className="flex-1 py-3 px-4 rounded-xl bg-[#3b6cf5] text-white font-semibold hover:bg-[#2d5be0] transition-all disabled:opacity-50 text-[14px] shadow-sm shadow-[#3b6cf5]/25">
                  {updateLoading ? 'Actualizando...' : 'Aplicar Cambios'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
