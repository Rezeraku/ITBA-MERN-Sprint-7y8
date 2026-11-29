import jwt from 'jsonwebtoken';
import { getJwtSecret } from '../config/jwt.js';
import { ApiError } from './errorHandler.js';
import User from '../models/User.js';

// Middleware de la etapa 2: valida el JWT que viaja en
//   Authorization: Bearer <token>
// Si es correcto, deja la identidad en req.user para que los controladores
// nunca tengan que leer el usuario del body.
export default function verifyToken(req, res, next) {
  const encabezado = req.headers.authorization ?? '';
  const [esquema, token, ...resto] = encabezado.trim().split(/\s+/);

  if (esquema?.toLowerCase() !== 'bearer' || !token || resto.length > 0) {
    return next(new ApiError(401, 'Necesitás iniciar sesión para hacer esto.'));
  }

  try {
    const payload = jwt.verify(token, getJwtSecret());

    // Un token firmado por nosotros siempre lleva el id del usuario. Si no
    // está, se trata como inválido (nunca se confía en el resto del body).
    if (!payload || typeof payload !== 'object' || !payload.id) {
      throw new Error('Token sin id de usuario.');
    }

    req.user = { id: String(payload.id), nombre: payload.nombre };
    return next();
  } catch {
    // Firma inválida, token vencido o con formato inesperado: mismo 401.
    return next(
      new ApiError(401, 'Tu sesión venció o el token no es válido. Iniciá sesión de nuevo.'),
    );
  }
}

// Se usa SIEMPRE después de verifyToken. El rol se lee de la base y no del
// token: si a alguien se le quita el permiso, deja de valer al instante y no
// hay que esperar a que venza la sesión.
export async function requireAdmin(req, res, next) {
  const user = await User.findById(req.user?.id);
  if (!user) throw new ApiError(401, 'La cuenta ya no existe.');

  if (user.role !== 'admin') {
    throw new ApiError(403, 'Necesitás permisos de administrador para hacer esto.');
  }

  next();
}
