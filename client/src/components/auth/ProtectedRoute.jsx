import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import Loading from '../ui/Loading.jsx';

// Envuelve páginas que necesitan sesión. Mientras AuthProvider valida el token
// guardado no redirige: así recargar /perfil no manda al login por un instante.
export default function ProtectedRoute({ children }) {
  const { usuario, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <Loading>Cargando sesión...</Loading>;
  }

  if (!usuario) {
    return (
      <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />
    );
  }

  return children;
}
