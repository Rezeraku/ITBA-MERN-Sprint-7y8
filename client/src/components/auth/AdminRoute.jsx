import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import Loading from '../ui/Loading.jsx';

// Como ProtectedRoute, pero además exige rol "admin". El backend vuelve a
// comprobarlo en cada escritura: esto solo evita mostrar la pantalla.
export default function AdminRoute({ children }) {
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

  if (usuario.role !== 'admin') {
    return (
      <main className="auth">
        <section className="auth__card" aria-labelledby="sin-permiso-title">
          <h1 id="sin-permiso-title" className="auth__title">
            Área restringida
          </h1>
          <p className="state-message state-message--error" role="status">
            No tenés acceso a esta sección. Estas páginas son solo para administradores de Hermanos
            Jota.
          </p>
          <Link className="btn btn--primary" to="/productos">
            Volver al catálogo
          </Link>
        </section>
      </main>
    );
  }

  return children;
}
