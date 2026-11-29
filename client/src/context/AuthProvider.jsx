import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthContext } from './AuthContext';
import {
  AUTH_UNAUTHORIZED_EVENT,
  clearAuthToken,
  getAuthToken,
  setAuthToken,
} from '../services/api';
import {
  getMe,
  login as loginRequest,
  register as registerRequest,
  updateMe as updateMeRequest,
} from '../services/authService';

// Claves que usaba el mock anterior (usuarios y contraseñas en texto plano).
// Se borran apenas arranca la app para no dejar datos sensibles en el navegador.
const CLAVES_VIEJAS = ['usuarios', 'sesion'];

export default function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [token, setToken] = useState(getAuthToken);
  // Aviso para la pantalla de login cuando no se pudo validar la sesión por red.
  const [sessionError, setSessionError] = useState(null);
  // Si había un token guardado, arranca en carga hasta que /auth/me lo valide.
  // Así las rutas protegidas no redirigen al login por un instante.
  const [loading, setLoading] = useState(() => Boolean(getAuthToken()));

  useEffect(() => {
    for (const clave of CLAVES_VIEJAS) {
      try {
        localStorage.removeItem(clave);
      } catch {
        // Storage desactivado: no hay nada que borrar.
      }
    }

    const guardado = getAuthToken();
    if (!guardado) {
      setLoading(false);
      return;
    }

    let cancelado = false;

    getMe()
      .then((usuarioValidado) => {
        if (!cancelado) setUsuario(usuarioValidado);
      })
      .catch((err) => {
        if (cancelado) return;
        // Solo se descarta el token si el backend dice que no sirve (401).
        // Un error de red no invalida la sesión: se puede reintentar al recargar.
        if (err?.status === 401) {
          clearAuthToken();
          setToken(null);
          setUsuario(null);
        } else {
          setSessionError(
            'No pudimos validar tu sesión. Revisá tu conexión y volvé a iniciar sesión.',
          );
        }
      })
      .finally(() => {
        if (!cancelado) setLoading(false);
      });

    return () => {
      cancelado = true;
    };
  }, []);

  const login = useCallback(async (credenciales) => {
    const datos = await loginRequest(credenciales);
    setAuthToken(datos.token);
    setToken(datos.token);
    setUsuario(datos.usuario);
    setSessionError(null);
    return datos.usuario;
  }, []);

  const register = useCallback((datos) => registerRequest(datos), []);

  const updateProfile = useCallback(async (datos) => {
    const usuarioActualizado = await updateMeRequest(datos);
    setUsuario(usuarioActualizado);
    return usuarioActualizado;
  }, []);

  const logout = useCallback(() => {
    clearAuthToken();
    setToken(null);
    setUsuario(null);
    setSessionError(null);
  }, []);

  // Cualquier petición autenticada que reciba 401 avisa acá (ver services/api.js):
  // así el token vencido cierra la sesión en toda la app, no solo al arrancar.
  useEffect(() => {
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, logout);
    return () => window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, logout);
  }, [logout]);

  const value = useMemo(
    () => ({ usuario, token, loading, sessionError, login, register, updateProfile, logout }),
    [usuario, token, loading, sessionError, login, register, updateProfile, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
