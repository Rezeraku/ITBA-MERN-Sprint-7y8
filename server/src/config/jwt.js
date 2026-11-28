import jwt from 'jsonwebtoken';

// El secreto NUNCA va escrito en el código: se lee de JWT_SECRET (.env en local,
// variables de entorno en Render).
export function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET no está definido en las variables de entorno.');
  return secret;
}

// Se llama al arrancar el servidor para fallar rápido (igual que con
// MONGODB_URI) y no recién en el primer login.
export function assertJwtConfig() {
  const secret = getJwtSecret();
  if (secret.length < 32) {
    throw new Error('JWT_SECRET es demasiado corto: usá al menos 32 caracteres aleatorios.');
  }
}

// El payload lleva solo datos NO sensibles: el id y el nombre. Nunca la contraseña.
export function firmarToken(usuario) {
  return jwt.sign({ id: usuario.id, nombre: usuario.nombre }, getJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}
