import { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getCustomers } from '../services/customerService';

export default function TopNavBar({ title = 'Resumen', onSearch }) {
  const [searchVal, setSearchVal] = useState('');
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [dark, setDark] = useState(() => localStorage.getItem('crm_theme') === 'dark');
  const [searchResults, setSearchResults] = useState([]);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const [searching, setSearching] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { logout } = useAuth();
  const searchRef = useRef(null);
  const debounceRef = useRef(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('crm_theme', dark ? 'dark' : 'light');
  }, [dark]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setShowSearchDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSearchChange = (e) => {
    const val = e.target.value;
    setSearchVal(val);
    clearTimeout(debounceRef.current);
    if (val.trim().length < 2) {
      setShowSearchDropdown(false);
      setSearchResults([]);
      if (onSearch) onSearch(val);
      return;
    }
    if (onSearch) onSearch(val);
    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await getCustomers(1, 5, val);
        setSearchResults(res.customers || []);
        setShowSearchDropdown(true);
      } catch { setSearchResults([]); }
      setSearching(false);
    }, 300);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setShowSearchDropdown(false);
    if (onSearch) onSearch(searchVal);
    if (searchVal.trim() && location.pathname !== '/customers') {
      navigate('/customers');
    }
  };

  const handleResultClick = (customer) => {
    setSearchVal(customer.name);
    setShowSearchDropdown(false);
    navigate('/customers');
  };

  const handleLogout = () => {
    setShowUserMenu(false);
    logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 h-16 flex justify-between items-center px-6 z-40 bg-white/80 backdrop-blur-xl border-b border-[#e2e5ec] dark:bg-[#111318]/80 dark:border-[#2a2d35]">
      <div className="flex items-center gap-4">
        <h2 className="text-[20px] font-semibold text-[#1a1d24] dark:text-[#e1e2e8]">{title}</h2>
        <div className="hidden md:flex items-center gap-2 px-3 py-1.5 bg-[#f0f2f5] rounded-full dark:bg-[#1d2024]">
          <div className="w-2 h-2 bg-[#22c55e] rounded-full animate-pulse" />
          <span className="text-[10px] text-[#6b7280] font-semibold uppercase tracking-wider">Sistema Activo</span>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div ref={searchRef} className="relative w-64">
          <form onSubmit={handleSearchSubmit}>
            <input type="text" value={searchVal} onChange={handleSearchChange}
              onFocus={() => searchResults.length > 0 && setShowSearchDropdown(true)}
              placeholder="Buscar clientes..."
              className="w-full bg-[#f4f5f7] border-none rounded-full px-4 py-2 text-[13px] focus:ring-2 focus:ring-[#3b6cf5]/20 transition-all dark:bg-[#1d2024] dark:text-[#e1e2e8] dark:placeholder-[#6b7280]" />
            <span className="material-symbols-outlined absolute right-3 top-[7px] text-[18px] text-[#9ca3af]">
              {searching ? 'sync' : 'search'}
            </span>
          </form>
          {showSearchDropdown && searchResults.length > 0 && (
            <div className="absolute top-full mt-1 left-0 right-0 bg-white dark:bg-[#0d0f13] rounded-xl shadow-2xl border border-[#e2e5ec] dark:border-[#2a2d35] py-1 overflow-hidden z-30">
              <div className="px-3 py-1.5 text-[10px] text-[#9ca3af] uppercase tracking-wider font-semibold">Clientes</div>
              {searchResults.map(c => (
                <button key={c.id} onClick={() => handleResultClick(c)}
                  className="w-full text-left px-3 py-2 text-[13px] hover:bg-[#f4f5f7] dark:hover:bg-[#1d2024] transition-colors flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full bg-[#eef2ff] flex items-center justify-center text-[10px] font-bold text-[#3b6cf5]">
                    {c.name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)}
                  </div>
                  <div>
                    <span className="text-[#374151] dark:text-[#e1e2e8]">{c.name}</span>
                    <span className="text-[#9ca3af] ml-2 text-[11px]">{c.email}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button onClick={() => setDark(!dark)}
            className="w-9 h-9 rounded-full hover:bg-[#f0f2f5] dark:hover:bg-[#272a2e] transition-colors flex items-center justify-center"
            title={dark ? 'Modo claro' : 'Modo oscuro'}>
            <span className="material-symbols-outlined text-[20px] text-[#6b7280]">
              {dark ? 'light_mode' : 'dark_mode'}
            </span>
          </button>
          <button onClick={() => navigate('/orders')}
            className="w-9 h-9 rounded-full hover:bg-[#f0f2f5] dark:hover:bg-[#272a2e] transition-colors flex items-center justify-center">
            <span className="material-symbols-outlined text-[20px] text-[#6b7280]">calendar_today</span>
          </button>
          <button onClick={() => navigate('/orders')}
            className="w-9 h-9 rounded-full hover:bg-[#f0f2f5] dark:hover:bg-[#272a2e] transition-colors flex items-center justify-center relative">
            <span className="material-symbols-outlined text-[20px] text-[#6b7280]">chat_bubble</span>
            <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-[#ef4444] rounded-full" />
          </button>

          <div className="relative ml-1">
            <button onClick={() => setShowUserMenu(!showUserMenu)}
              className="flex items-center gap-2 pl-2 pr-1.5 py-1 border border-[#e2e5ec] dark:border-[#2a2d35] rounded-full hover:bg-[#f4f5f7] dark:hover:bg-[#1d2024] transition-colors">
              <span className="text-[13px] font-medium text-[#374151] dark:text-[#e1e2e8]">Admin</span>
              <div className="w-8 h-8 rounded-full bg-[#3b6cf5] flex items-center justify-center text-white text-[13px] font-bold">
                A
              </div>
            </button>
            {showUserMenu && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setShowUserMenu(false)} />
                <div className="absolute right-0 top-full mt-2 z-20 w-52 bg-white dark:bg-[#0d0f13] rounded-xl shadow-2xl border border-[#e2e5ec] dark:border-[#2a2d35] py-1.5 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-[#e2e5ec] dark:border-[#2a2d35]">
                    <p className="font-semibold text-[13px] text-[#1a1d24] dark:text-[#e1e2e8]">Admin User</p>
                  </div>
                  <button onClick={() => { setShowUserMenu(false); navigate('/orders'); }}
                    className="w-full text-left px-4 py-2.5 text-[13px] hover:bg-[#f4f5f7] dark:hover:bg-[#1d2024] transition-colors dark:text-[#e1e2e8] flex items-center gap-2">
                    <span className="material-symbols-outlined text-[18px]">notifications</span>Notificaciones
                  </button>
                  <button onClick={handleLogout}
                    className="w-full text-left px-4 py-2.5 text-[13px] hover:bg-[#fef2f2] dark:hover:bg-[#1d2024] transition-colors text-[#ef4444] flex items-center gap-2">
                    <span className="material-symbols-outlined text-[18px]">logout</span>Cerrar Sesion
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
