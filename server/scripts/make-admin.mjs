// Da o quita permisos de administrador a un usuario que ya existe.
//
// Uso (desde server/):
//   npm run make-admin -- ana@mail.com           → rol "admin"
//   npm run make-admin -- ana@mail.com --quitar  → vuelve a "user"
//
// Es el único camino para crear el primer admin: el registro siempre crea
// usuarios con rol "user" y la API no permite cambiar el rol.

import 'dotenv/config';
import dns from 'node:dns';
import mongoose from 'mongoose';
import User from '../src/models/User.js';

// Mismo ajuste que seed.js y server.js: algunos DNS locales rechazan las
// consultas SRV que necesita mongodb+srv:// (Atlas).
if (process.env.NODE_ENV !== 'production') {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
}

const email = process.argv[2]?.trim().toLowerCase();
const quitar = process.argv.includes('--quitar');

if (!email) {
  console.error('Uso: npm run make-admin -- <email> [--quitar]');
  process.exit(1);
}

if (!process.env.MONGODB_URI) {
  console.error('Falta MONGODB_URI en el entorno (revisá server/.env).');
  process.exit(1);
}

try {
  await mongoose.connect(process.env.MONGODB_URI);

  const user = await User.findOneAndUpdate(
    { email },
    { role: quitar ? 'user' : 'admin' },
    { new: true },
  );

  if (!user) {
    console.error(`No existe un usuario con el email ${email}. Registrate primero.`);
    process.exitCode = 1;
  } else {
    console.log(`${email} ahora tiene rol "${user.role}".`);
  }
} catch (err) {
  console.error('No se pudo actualizar el rol:', err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
