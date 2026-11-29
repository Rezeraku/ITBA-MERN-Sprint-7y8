// Tests de la extensión de administración: el catálogo sigue siendo público,
// pero crear, editar y borrar productos requiere un usuario con rol "admin".
// Corren sin MongoDB ni internet (base en memoria de helpers.js).
import { test, describe, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

process.env.JWT_SECRET = 'secreto-de-prueba-de-al-menos-32-caracteres-xxxxxxxx';

const { instalarBaseEnMemoria } = await import('./helpers.js');
const memoria = instalarBaseEnMemoria();
const { default: app } = await import('../src/app.js');

// El logger imprime una línea por pedido: se silencia para leer mejor los resultados.
const logOriginal = console.log;
let server;
let base;

before(async () => {
  console.log = () => {};
  await new Promise((ok) => {
    server = app.listen(0, ok);
  });
  base = `http://localhost:${server.address().port}/api`;
});
after(() => {
  console.log = logOriginal;
  server.close();
});
beforeEach(() => memoria.reset());

async function pedir(metodo, ruta, { body, token } = {}) {
  const res = await fetch(`${base}${ruta}`, {
    method: metodo,
    headers: {
      ...(body && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

const USUARIO = {
  nombre: 'Ana',
  apellido: 'Gómez',
  email: 'ana@mail.com',
  telefono: '1155550000',
  password: 'clave-segura-1',
};

const PRODUCTO = {
  nombre: 'Producto de prueba',
  precio: 1000,
  stock: 1,
  categoria: 'prueba',
};

// Registra la cuenta, le da el rol pedido directamente en la base (en la app
// real eso solo se hace con `npm run make-admin`) y devuelve el token del login.
async function crearSesion(role = 'user', email = USUARIO.email) {
  const registro = await pedir('POST', '/auth/register', { body: { ...USUARIO, email } });
  assert.equal(registro.status, 201);

  if (role === 'admin') {
    memoria.db.users.find((u) => u.email === email).role = 'admin';
  }

  const login = await pedir('POST', '/auth/login', {
    body: { email, password: USUARIO.password },
  });
  assert.equal(login.status, 200);
  return { token: login.body.data.token, usuario: login.body.data.usuario };
}

describe('Catálogo público', () => {
  test('GET /api/productos sigue abierto sin token', async () => {
    const { status, body } = await pedir('GET', '/productos');

    assert.equal(status, 200);
    assert.deepEqual(body.data, []);
  });
});

describe('Escritura de productos', () => {
  test('sin token → 401', async () => {
    const { status, body } = await pedir('POST', '/productos', { body: PRODUCTO });

    assert.equal(status, 401);
    assert.equal(body.error.code, 'UNAUTHORIZED');
    assert.equal(memoria.db.products.length, 0);
  });

  test('con un usuario común → 403 y no crea nada', async () => {
    const { token } = await crearSesion('user');
    const { status, body } = await pedir('POST', '/productos', { body: PRODUCTO, token });

    assert.equal(status, 403);
    assert.equal(body.error.code, 'FORBIDDEN');
    assert.equal(memoria.db.products.length, 0);
  });

  test('con un admin → crea, edita y borra', async () => {
    const { token } = await crearSesion('admin');

    const alta = await pedir('POST', '/productos', { body: PRODUCTO, token });
    assert.equal(alta.status, 201);
    const id = alta.body.data.id;
    assert.ok(id);

    const edicion = await pedir('PUT', `/productos/${id}`, { body: { precio: 2000 }, token });
    assert.equal(edicion.status, 200);
    assert.equal(edicion.body.data.precio, 2000);

    const baja = await pedir('DELETE', `/productos/${id}`, { token });
    assert.equal(baja.status, 200);
    assert.equal(memoria.db.products.length, 0);
  });

  test('un usuario común tampoco puede editar ni borrar', async () => {
    // Un admin crea el producto y después se intenta con otra cuenta.
    const admin = await crearSesion('admin', 'admin@mail.com');
    const alta = await pedir('POST', '/productos', { body: PRODUCTO, token: admin.token });
    assert.equal(alta.status, 201);
    const id = alta.body.data.id;

    const comun = await crearSesion('user', 'comun@mail.com');

    const edicion = await pedir('PUT', `/productos/${id}`, {
      body: { precio: 1 },
      token: comun.token,
    });
    assert.equal(edicion.status, 403);

    const baja = await pedir('DELETE', `/productos/${id}`, { token: comun.token });
    assert.equal(baja.status, 403);

    // El producto sigue intacto y con el precio original.
    assert.equal(memoria.db.products.length, 1);
    assert.equal(memoria.db.products[0].precio, 1000);
  });
});

describe('El rol no se puede escalar desde la API', () => {
  test('register ignora "role" del body y crea un usuario común', async () => {
    const { status, body } = await pedir('POST', '/auth/register', {
      body: { ...USUARIO, role: 'admin' },
    });

    assert.equal(status, 201);
    assert.equal(body.data.role, 'user');

    const login = await pedir('POST', '/auth/login', {
      body: { email: USUARIO.email, password: USUARIO.password },
    });
    const intento = await pedir('POST', '/productos', {
      body: PRODUCTO,
      token: login.body.data.token,
    });
    assert.equal(intento.status, 403);
  });

  test('PATCH /api/auth/me rechaza el campo role', async () => {
    const { token } = await crearSesion('user');
    const { status, body } = await pedir('PATCH', '/auth/me', {
      body: { role: 'admin' },
      token,
    });

    assert.equal(status, 400);
    assert.equal(body.error.code, 'BAD_REQUEST');
  });
});
