import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [seedMsg, setSeedMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(username, password);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.detail || 'Credenciales invalidas');
    } finally {
      setLoading(false);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    setSeedMsg('Cargando datos de demostracion...');
    try {
      await login('admin', 'admin123');
      const res = await api.post('/api/seed');
      setSeedMsg(`Cargado: ${Object.values(res.data).map(v => v.message || v.subject || 'ok').join(', ')}`);
    } catch (err) {
      setSeedMsg('Error: ' + (err.response?.data?.detail || err.message));
    }
    setSeeding(false);
  };

  return (
    <div className="min-h-screen bg-[#f4f5f7] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-3xl shadow-xl border border-[#e8ebf0] p-8">
          <div className="text-center mb-8">
            <div className="w-16 h-16 rounded-2xl bg-[#3b6cf5] flex items-center justify-center mx-auto mb-4 shadow-lg shadow-[#3b6cf5]/30">
              <span className="material-symbols-outlined text-white text-[32px]" style={{ fontVariationSettings: "'FILL' 1" }}>hub</span>
            </div>
            <h1 className="text-[24px] font-bold text-[#1a1d24] tracking-tight">SalesHub CRM</h1>
            <p className="text-[13px] text-[#6b7280] mt-1">Edicion Empresarial</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="bg-red-50 text-[#dc2626] px-4 py-3 rounded-xl text-[13px] flex items-center gap-2 border border-red-100">
                <span className="material-symbols-outlined text-[18px]">error</span>
                {error}
              </div>
            )}

            <div>
              <label className="text-[12px] font-semibold text-[#374151] mb-1.5 block">Usuario</label>
              <input type="text" value={username} onChange={e => setUsername(e.target.value)}
                placeholder="admin" required
                className="w-full bg-[#f4f5f7] border border-transparent rounded-xl px-4 py-3 text-[14px] focus:ring-2 focus:ring-[#3b6cf5]/20 focus:border-[#3b6cf5] outline-none transition-all" />
            </div>

            <div>
              <label className="text-[12px] font-semibold text-[#374151] mb-1.5 block">Contrasena</label>
              <input type="password" value={password} onChange={e => setPassword(e.target.value)}
                placeholder="admin123" required
                className="w-full bg-[#f4f5f7] border border-transparent rounded-xl px-4 py-3 text-[14px] focus:ring-2 focus:ring-[#3b6cf5]/20 focus:border-[#3b6cf5] outline-none transition-all" />
            </div>

            <button type="submit" disabled={loading}
              className="w-full bg-[#3b6cf5] text-white font-semibold py-3 rounded-xl hover:bg-[#2d5be0] active:scale-[0.98] transition-all disabled:opacity-50 flex items-center justify-center gap-2 text-[14px] shadow-lg shadow-[#3b6cf5]/25">
              {loading ? (
                <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : null}
              {loading ? 'Ingresando...' : 'Iniciar Sesion'}
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-[#e8ebf0]">
            <div className="text-center mb-4">
              <p className="text-[10px] text-[#9ca3af] uppercase tracking-[0.15em] font-bold">Credenciales de Demo</p>
              <p className="text-[13px] text-[#6b7280] mt-1 font-mono">admin / admin123</p>
            </div>
            <button onClick={handleSeed} disabled={seeding}
              className="w-full py-3 rounded-xl border-2 border-dashed border-[#e2e5ec] text-[#6b7280] text-[13px] font-semibold hover:border-[#3b6cf5] hover:text-[#3b6cf5] transition-all disabled:opacity-50 flex items-center justify-center gap-2">
              <span className="material-symbols-outlined text-[18px]">database</span>
              {seeding ? 'Cargando...' : 'Cargar Datos de Demo'}
            </button>
            {seedMsg && <p className="text-[11px] text-center mt-3 text-[#6b7280]">{seedMsg}</p>}
          </div>
        </div>
        <p className="text-center text-[11px] text-[#9ca3af] mt-6">SalesHub CRM v1.0 — Arquitectura SOA</p>
      </div>
    </div>
  );
}
