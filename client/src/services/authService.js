import { http } from './api';

// POST /api/auth/login → { token, usuario }
export function login(credenciales, options) {
  return http.post('/auth/login', credenciales, options);
}

// POST /api/auth/register → usuario creado (201). No inicia sesión.
export function register(datos, options) {
  return http.post('/auth/register', datos, options);
}

// GET /api/auth/me → usuario del token; 401 si el token venció o no es válido.
export function getMe(options) {
  return http.get('/auth/me', options);
}

// PATCH /api/auth/me → actualiza el perfil y opcionalmente la contraseña.
export function updateMe(datos, options) {
  return http.patch('/auth/me', datos, options);
}
