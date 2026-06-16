import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const NAV_ITEMS = [
  { icon: 'dashboard', label: 'Resumen', path: '/' },
  { icon: 'group', label: 'Clientes', path: '/customers' },
  { icon: 'inventory_2', label: 'Productos', path: '/products' },
  { icon: 'shopping_cart', label: 'Ordenes', path: '/orders' },
];

export default function SideNavBar() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <aside className="fixed left-0 top-0 h-full w-[260px] flex flex-col z-50 bg-[#0a1628]">
      <div className="px-6 py-7">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-[#3b6cf5] rounded-xl flex items-center justify-center text-white shadow-lg shadow-[#3b6cf5]/30">
            <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>hub</span>
          </div>
          <div>
            <h1 className="text-[17px] font-bold text-white tracking-tight">SalesHub CRM</h1>
            <p className="text-[10px] text-[#7b8db0] uppercase tracking-[0.1em] font-semibold">Edicion Empresarial</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 flex flex-col gap-1 px-3 mt-2">
        {NAV_ITEMS.map(item => (
          <NavLink key={item.label} to={item.path}
            className={({ isActive }) =>
              `flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${
                isActive
                  ? 'bg-[#3b6cf5] text-white shadow-lg shadow-[#3b6cf5]/25'
                  : 'text-[#8b9cc0] hover:text-white hover:bg-white/5'
              }`
            }>
            <span className="material-symbols-outlined text-[22px]">{item.icon}</span>
            <span className="text-[14px] font-medium">{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="px-3 mb-6">
        <button
          onClick={() => navigate('/orders')}
          className="w-full bg-[#3b6cf5] py-3 rounded-xl text-white text-[13px] font-semibold flex items-center justify-center gap-2 hover:bg-[#2d5be0] active:scale-[0.98] transition-all shadow-lg shadow-[#3b6cf5]/25">
          <span className="material-symbols-outlined text-[20px]">add</span>
          Nuevo Registro
        </button>
      </div>

      <div className="border-t border-white/5 pt-3 pb-6 flex flex-col gap-1 px-3">
        <NavLink to="/orders"
          className="flex items-center gap-3 px-4 py-3 rounded-xl text-[#8b9cc0] hover:text-white hover:bg-white/5 transition-all">
          <span className="material-symbols-outlined text-[22px]">notifications</span>
          <span className="text-[14px] font-medium">Notificaciones</span>
        </NavLink>
        <button onClick={handleLogout}
          className="flex items-center gap-3 px-4 py-3 rounded-xl text-[#8b9cc0] hover:text-white hover:bg-white/5 transition-all text-left w-full">
          <span className="material-symbols-outlined text-[22px]">logout</span>
          <span className="text-[14px] font-medium">Cerrar Sesion</span>
        </button>
      </div>
    </aside>
  );
}
