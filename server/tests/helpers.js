// Base de datos EN MEMORIA para los tests: reemplaza los métodos de Mongoose que
// usan los controladores. Los modelos son los reales, así que la validación del
// esquema (campos requeridos, formato de email, etc.) sí se ejecuta; lo que NO se
// prueba acá es MongoDB en sí (índices únicos reales, conexión, etc.).
import User from '../src/models/User.js';
import Product from '../src/models/Product.js';
import Order from '../src/models/Order.js';

export function instalarBaseEnMemoria() {
  const db = { users: [], products: [], orders: [] };

  // Algo "await-able" que también acepta .select().
  const consulta = (resolver) => {
    const q = {
      select: () => q,
      then: (ok, ko) => Promise.resolve().then(resolver).then(ok, ko),
    };
    return q;
  };

  // --- Usuarios ---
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

  // --- Productos ---
  Product.find = () => consulta(() => [...db.products]);
  Product.findById = (id) =>
    consulta(() => db.products.find((p) => String(p.id) === String(id)) ?? null);
  Product.findByIdAndDelete = async (id) => {
    const indice = db.products.findIndex((p) => String(p.id) === String(id));
    if (indice === -1) return null;
    return db.products.splice(indice, 1)[0];
  };
  Product.prototype.save = async function () {
    await this.validate();
    if (!db.products.includes(this)) db.products.push(this);
    return this;
  };

  // --- Pedidos ---
  // Los controladores usan Order.find({ usuario }).sort({ createdAt: -1 }).
  // El stub aplica de verdad el orden pedido, así un test de "más nuevo primero"
  // no pasa por casualidad.
  Order.find = (filtro = {}) => {
    let orden = null;
    const q = {
      sort: (criterio) => {
        const [par] = Object.entries(criterio ?? {});
        if (par) orden = { campo: par[0], descendente: par[1] === -1 };
        return q;
      },
      then: (ok, ko) =>
        Promise.resolve()
          .then(() => {
            const lista = db.orders.filter(
              (o) => !filtro.usuario || String(o.usuario) === String(filtro.usuario),
            );
            if (!orden) return lista;
            return [...lista].sort((a, b) => {
              const va = a[orden.campo];
              const vb = b[orden.campo];
              const comparacion = va < vb ? -1 : va > vb ? 1 : 0;
              return orden.descendente ? -comparacion : comparacion;
            });
          })
          .then(ok, ko),
    };
    return q;
  };
  Order.prototype.save = async function () {
    await this.validate();
    if (!this.createdAt) this.createdAt = new Date();
    this.updatedAt = new Date();
    if (!db.orders.includes(this)) db.orders.push(this);
    return this;
  };

  return {
    db,
    reset() {
      db.users.length = 0;
      db.products.length = 0;
      db.orders.length = 0;
    },
  };
}
