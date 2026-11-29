import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import AuthProvider from './context/AuthProvider.jsx';
import CartProvider from './context/CartProvider.jsx';
import Navbar from './components/layout/Navbar.jsx';
import Footer from './components/layout/Footer.jsx';
import ScrollToTop from './components/layout/ScrollToTop.jsx';
import ErrorBoundary from './components/ui/ErrorBoundary.jsx';
import Loading from './components/ui/Loading.jsx';
import ProtectedRoute from './components/auth/ProtectedRoute.jsx';
import AdminRoute from './components/auth/AdminRoute.jsx';
import CrearProducto from './pages/admin/CrearProducto.jsx';
import ProductosAdmin from './pages/admin/ProductosAdmin.jsx';
import EditarProducto from './pages/admin/EditarProducto.jsx';

import { useAuth } from './hooks/useAuth.js';
import { destinoInterno } from './utils/redirects.js';

import Home from './pages/Home.jsx';
import NotFound from './pages/NotFound.jsx';
import Productos from './pages/Productos.jsx';
import Producto from './pages/Producto.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Registro.jsx';
import Cuenta from './pages/Cuenta.jsx';
import MisPedidos from './pages/MisPedidos.jsx';
import Contacto from './pages/Contacto.jsx';
import Carrito from './pages/Carrito.jsx';

import Terminos from './pages/Terminos.jsx';
import Privacidad from './pages/Privacidad.jsx';
import CambiosDevoluciones from './pages/CambiosDevoluciones.jsx';

// Si ya hay sesión, /login y /registro vuelven al destino guardado (o al perfil).
function LoginRoute() {
  const { usuario, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Loading>Cargando sesión...</Loading>;
  if (usuario) return <Navigate to={destinoInterno(location.state?.from)} replace />;
  return <Login />;
}

function RegistroRoute() {
  const { usuario, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Loading>Cargando sesión...</Loading>;
  if (usuario) return <Navigate to={destinoInterno(location.state?.from)} replace />;
  return <Register />;
}

function AppRoutes() {
  const { pathname } = useLocation();
  const { usuario, logout, updateProfile } = useAuth();

  return (
    <ErrorBoundary key={pathname}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/productos" element={<Productos />} />
        <Route path="/productos/:id" element={<Producto />} />
        <Route path="/carrito" element={<Carrito />} />

        <Route path="/contacto" element={<Contacto />} />
        <Route path="/terminos" element={<Terminos />} />
        <Route path="/privacidad" element={<Privacidad />} />
        <Route path="/cambios-devoluciones" element={<CambiosDevoluciones />} />

        <Route
          path="/admin/crear-producto"
          element={
            <AdminRoute>
              <CrearProducto />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/productos"
          element={
            <AdminRoute>
              <ProductosAdmin />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/editar-producto/:id"
          element={
            <AdminRoute>
              <EditarProducto />
            </AdminRoute>
          }
        />

        <Route path="/login" element={<LoginRoute />} />
        <Route path="/registro" element={<RegistroRoute />} />
        {/* Rutas viejas: se mantienen para no romper enlaces guardados. */}
        <Route path="/register" element={<Navigate to="/registro" replace />} />

        <Route
          path="/perfil"
          element={
            <ProtectedRoute>
              <Cuenta usuario={usuario} onActualizar={updateProfile} onLogout={logout} />
            </ProtectedRoute>
          }
        />
        <Route path="/cuenta" element={<Navigate to="/perfil" replace />} />

        <Route
          path="/mis-pedidos"
          element={
            <ProtectedRoute>
              <MisPedidos />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<NotFound />} />
      </Routes>
    </ErrorBoundary>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <BrowserRouter>
          <ScrollToTop />
          <Navbar />
          <div id="live-region" className="visually-hidden" role="status" aria-live="polite" />
          <AppRoutes />
          <Footer />
        </BrowserRouter>
      </CartProvider>
    </AuthProvider>
  );
}
