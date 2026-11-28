import { useContext } from 'react';
import { AuthContext } from '../context/AuthContext';

// Acceso a la sesión desde cualquier componente:
//   const { usuario, token, loading, login, register, logout } = useAuth();
export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth tiene que usarse dentro de <AuthProvider>.');
  return auth;
}
