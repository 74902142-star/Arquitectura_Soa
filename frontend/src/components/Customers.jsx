import { useState, useEffect } from 'react';
import { getCustomers, createCustomer, deleteCustomer } from '../services/customerService';

export default function Customers({ searchQuery }) {
  const [customers, setCustomers] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', company: '' });
  const [submitLoading, setSubmitLoading] = useState(false);
  const limit = 10;
  const totalPages = Math.ceil(total / limit);
  const effectiveSearch = searchQuery || search;

  async function load() {
    setLoading(true);
    try {
      const res = await getCustomers(page, limit, effectiveSearch);
      setCustomers(res.customers || []);
      setTotal(res.total || 0);
    } catch (err) { console.error(err); }
    setLoading(false);
  }

  useEffect(() => { load(); }, [page, effectiveSearch]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSubmitLoading(true);
    try {
      await createCustomer(form);
      setShowModal(false);
      setForm({ name: '', email: '', phone: '', company: '' });
      load();
    } catch (err) { console.error(err); }
    setSubmitLoading(false);
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Eliminar "${name}"? Esta accion no se puede deshacer.`)) return;
    try {
      await deleteCustomer(id);
      load();
    } catch (err) { console.error(err); }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2 text-[13px]">
          <span className="text-[#9ca3af]">Directorio</span>
          <span className="material-symbols-outlined text-[16px] text-[#d1d5db]">chevron_right</span>
          <span className="text-[#1a1d24] font-semibold">Clientes Activos</span>
        </div>
        <div className="flex items-center gap-2">
          <button className="px-4 py-2 rounded-xl border border-[#e2e5ec] text-[#6b7280] hover:bg-[#f4f5f7] transition-colors flex items-center gap-2 text-[13px] font-medium">
            <span className="material-symbols-outlined text-[18px]">filter_list</span>Filtrar
          </button>
          <button onClick={() => setShowModal(true)}
            className="flex items-center gap-2 bg-[#3b6cf5] px-4 py-2 rounded-xl text-white text-[13px] font-semibold hover:bg-[#2d5be0] transition-all shadow-sm shadow-[#3b6cf5]/25">
            <span className="material-symbols-outlined text-[18px]">person_add</span>Nuevo Cliente
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[#e8ebf0] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#f8f9fb] border-b border-[#e8ebf0]">
                {['Nombre', 'Email Contacto', 'Total Compras', 'Ultima Compra', 'Estado', ''].map(h => (
                  <th key={h} className="px-6 py-3.5 text-[11px] uppercase text-[#6b7280] font-semibold tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-b border-[#f0f2f5]">
                    {Array.from({ length: 6 }).map((_, j) => (
                      <td key={j} className="px-6 py-4">
                        <div className="h-4 bg-[#f0f2f5] rounded-lg animate-pulse" style={{ width: j === 0 ? 140 : j === 1 ? 160 : j === 2 ? 80 : 90 }} />
                      </td>
                    ))}
                  </tr>
                ))
              ) : (
                customers.map(c => (
                  <tr key={c.id} className="group hover:bg-[#f8f9fb] transition-colors border-b border-[#f0f2f5] last:border-0">
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-[#eef2ff] flex items-center justify-center font-bold text-[#3b6cf5] text-[12px]">
                          {c.name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)}
                        </div>
                        <span className="text-[14px] font-medium text-[#1a1d24]">{c.name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-3.5"><span className="text-[13px] text-[#6b7280] font-mono">{c.email}</span></td>
                    <td className="px-6 py-3.5 text-right"><span className="text-[14px] font-semibold text-[#1a1d24]">S/ {c.total_spent?.toFixed(2)}</span></td>
                    <td className="px-6 py-3.5"><span className="text-[13px] text-[#6b7280]">{c.last_purchase ? new Date(c.last_purchase).toLocaleDateString('es-ES') : '—'}</span></td>
                    <td className="px-6 py-3.5 text-center">
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                        c.status === 'Active' ? 'bg-emerald-50 text-emerald-700' :
                        c.status === 'Inactive' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'
                      }`}>{c.status === 'Active' ? 'Activo' : c.status === 'Inactive' ? 'Inactivo' : c.status}</span>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => handleDelete(c.id, c.name)}
                          className="p-1.5 hover:bg-red-50 rounded-lg transition-colors" title="Eliminar cliente">
                          <span className="material-symbols-outlined text-[18px] text-[#ef4444]">delete</span>
                        </button>
                        <button className="p-1.5 hover:bg-[#f0f2f5] rounded-lg transition-colors">
                          <span className="material-symbols-outlined text-[18px] text-[#9ca3af]">more_vert</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-6 py-3.5 bg-[#f8f9fb] border-t border-[#e8ebf0] flex items-center justify-between">
          <span className="text-[13px] text-[#6b7280]">Mostrando {Math.min(limit, total)} de {total} clientes</span>
          <div className="flex items-center gap-1">
            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1}
              className="p-1.5 text-[#6b7280] hover:bg-white rounded-lg disabled:opacity-30 transition-colors">
              <span className="material-symbols-outlined text-[20px]">chevron_left</span>
            </button>
            <div className="flex items-center px-1">
              {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => i + 1).map(p => (
                <button key={p} onClick={() => setPage(p)}
                  className={`w-8 h-8 flex items-center justify-center rounded-lg text-[13px] font-medium transition-colors ${
                    p === page ? 'bg-[#3b6cf5] text-white shadow-sm' : 'text-[#6b7280] hover:bg-white'
                  }`}>{p}</button>
              ))}
            </div>
            <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages}
              className="p-1.5 text-[#6b7280] hover:bg-white rounded-lg disabled:opacity-30 transition-colors">
              <span className="material-symbols-outlined text-[20px]">chevron_right</span>
            </button>
          </div>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowModal(false)} />
          <div className="relative bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-[#e8ebf0] flex justify-between items-center">
              <h3 className="text-[17px] font-semibold text-[#1a1d24]">Nuevo Cliente</h3>
              <button onClick={() => setShowModal(false)} className="text-[#9ca3af] hover:text-[#374151] transition-colors">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-6 space-y-4">
              <div>
                <label className="text-[11px] uppercase text-[#6b7280] font-semibold tracking-wider mb-1.5 block">Nombre</label>
                <input required value={form.name} onChange={e => setForm({...form, name: e.target.value})}
                  className="w-full bg-[#f4f5f7] border border-transparent rounded-xl text-[14px] py-3 px-4 focus:border-[#3b6cf5] focus:ring-2 focus:ring-[#3b6cf5]/10 outline-none transition-all" />
              </div>
              <div>
                <label className="text-[11px] uppercase text-[#6b7280] font-semibold tracking-wider mb-1.5 block">Email</label>
                <input type="email" required value={form.email} onChange={e => setForm({...form, email: e.target.value})}
                  className="w-full bg-[#f4f5f7] border border-transparent rounded-xl text-[14px] py-3 px-4 focus:border-[#3b6cf5] focus:ring-2 focus:ring-[#3b6cf5]/10 outline-none transition-all" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[11px] uppercase text-[#6b7280] font-semibold tracking-wider mb-1.5 block">Telefono</label>
                  <input value={form.phone} onChange={e => setForm({...form, phone: e.target.value})}
                    className="w-full bg-[#f4f5f7] border border-transparent rounded-xl text-[14px] py-3 px-4 focus:border-[#3b6cf5] focus:ring-2 focus:ring-[#3b6cf5]/10 outline-none transition-all" />
                </div>
                <div>
                  <label className="text-[11px] uppercase text-[#6b7280] font-semibold tracking-wider mb-1.5 block">Empresa</label>
                  <input value={form.company} onChange={e => setForm({...form, company: e.target.value})}
                    className="w-full bg-[#f4f5f7] border border-transparent rounded-xl text-[14px] py-3 px-4 focus:border-[#3b6cf5] focus:ring-2 focus:ring-[#3b6cf5]/10 outline-none transition-all" />
                </div>
              </div>
              <div className="flex gap-3 pt-4">
                <button type="button" onClick={() => setShowModal(false)}
                  className="flex-1 py-3 px-4 rounded-xl border border-[#e2e5ec] font-semibold text-[#374151] hover:bg-[#f4f5f7] transition-colors text-[14px]">Cancelar</button>
                <button type="submit" disabled={submitLoading}
                  className="flex-1 py-3 px-4 rounded-xl bg-[#3b6cf5] text-white font-semibold hover:bg-[#2d5be0] transition-all disabled:opacity-50 text-[14px] shadow-sm shadow-[#3b6cf5]/25">
                  {submitLoading ? 'Creando...' : 'Crear Cliente'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
