import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import SideNavBar from '../components/SideNavBar';
import TopNavBar from '../components/TopNavBar';

export default function ProtectedLayout({ title, children, onSearch }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f4f5f7] flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-[#3b6cf5]/30 border-t-[#3b6cf5] rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="min-h-screen bg-[#f4f5f7]">
      <SideNavBar />
      <div className="ml-[260px] min-h-screen flex flex-col">
        <TopNavBar title={title} onSearch={onSearch} />
        <main className="flex-1 p-6 space-y-5 overflow-y-auto no-scrollbar">
          {children}
        </main>
      </div>
    </div>
  );
}
