// Base de datos EN MEMORIA para los tests: reemplaza los métodos de Mongoose que
// usan los controladores. El modelo es el real, así que la validación del esquema
// (campos requeridos, formato de email, etc.) sí se ejecuta; lo que NO se prueba
// acá es MongoDB en sí (índice único real, conexión, etc.).
import User from '../src/models/User.js';

export function instalarBaseEnMemoria() {
  const db = { users: [] };

  // Algo "await-able" que también acepta .select().
  const consulta = (resolver) => {
    const q = {
      select: () => q,
      then: (ok, ko) => Promise.resolve().then(resolver).then(ok, ko),
    };
    return q;
  };

  User.findOne = (f) => consulta(() => db.users.find((u) => u.email === f.email) ?? null);
  User.findById = (id) => consulta(() => db.users.find((u) => u.id === String(id)) ?? null);
  User.prototype.save = async function () {
    await this.validate();
    if (!db.users.includes(this)) {
      if (db.users.some((u) => u.email === this.email)) {
        throw Object.assign(new Error('E11000 duplicate key'), { code: 11000 });
      }
      db.users.push(this);
    }
    return this;
  };

  return {
    db,
    reset() {
      db.users.length = 0;
    },
  };
}
