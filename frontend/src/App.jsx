import { useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import ProtectedLayout from './layouts/ProtectedLayout';
import LoginPage from './components/LoginPage';
import Dashboard from './components/Dashboard';
import Customers from './components/Customers';
import Products from './components/Products';
import Orders from './components/Orders';

function ProtectedRoute({ title, children, searchQuery, onSearch }) {
  return (
    <ProtectedLayout title={title} onSearch={onSearch}>
      {children}
    </ProtectedLayout>
  );
}

export default function App() {
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />
      <Route path="/" element={<ProtectedRoute title="Resumen" searchQuery={searchQuery} onSearch={setSearchQuery}><Dashboard searchQuery={searchQuery} /></ProtectedRoute>} />
      <Route path="/customers" element={<ProtectedRoute title="Clientes" searchQuery={searchQuery} onSearch={setSearchQuery}><Customers searchQuery={searchQuery} /></ProtectedRoute>} />
      <Route path="/products" element={<ProtectedRoute title="Productos" searchQuery={searchQuery} onSearch={setSearchQuery}><Products searchQuery={searchQuery} /></ProtectedRoute>} />
      <Route path="/orders" element={<ProtectedRoute title="Ordenes" searchQuery={searchQuery} onSearch={setSearchQuery}><Orders searchQuery={searchQuery} /></ProtectedRoute>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
