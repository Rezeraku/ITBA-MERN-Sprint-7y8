// Tests de la etapa 2: middleware JWT, GET /api/auth/me y pedidos.
// Corren sin MongoDB ni internet (base en memoria de helpers.js).
import { test, describe, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

process.env.JWT_SECRET = 'secreto-de-prueba-de-al-menos-32-caracteres-xxxxxxxx';

const { instalarBaseEnMemoria } = await import('./helpers.js');
const memoria = instalarBaseEnMemoria();
const { default: app } = await import('../src/app.js');
const { default: Product } = await import('../src/models/Product.js');
const jwt = (await import('jsonwebtoken')).default;

const logOriginal = console.log;
let server;
let base;
let contador = 0;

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
beforeEach(() => {
  memoria.reset();
  contador = 0;
});

async function pedir(metodo, ruta, { body, token } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${base}${ruta}`, {
    method: metodo,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

const PASSWORD = 'clave-segura-1';

async function crearUsuario(email = `persona${++contador}@mail.com`) {
  const registro = await pedir('POST', '/auth/register', {
    body: {
      nombre: 'Ana',
      apellido: 'Gómez',
      email,
      telefono: '1155550000',
      password: PASSWORD,
    },
  });
  assert.equal(registro.status, 201);

  const login = await pedir('POST', '/auth/login', { body: { email, password: PASSWORD } });
  assert.equal(login.status, 200);

  return { token: login.body.data.token, usuario: login.body.data.usuario };
}

async function crearProducto({ nombre = 'Silla de roble', precio = 2500 } = {}) {
  // El alta por API requiere ser admin; acá el producto es solo preparación
  // del escenario, así que se guarda directo en la base en memoria.
  const producto = new Product({
    nombre,
    descripcion: 'Producto de prueba',
    precio,
    stock: 10,
  });
  await producto.save();
  return producto.toJSON();
}

describe('Middleware JWT', () => {
  test('sin token, POST y GET /api/pedidos responden 401', async () => {
    const post = await pedir('POST', '/pedidos', { body: { items: [] } });
    const get = await pedir('GET', '/pedidos');

    assert.equal(post.status, 401);
    assert.equal(get.status, 401);
    assert.equal(get.body.error.code, 'UNAUTHORIZED');
  });

  test('token inválido o vencido responde 401', async () => {
    const { usuario } = await crearUsuario();

    const invalido = await pedir('GET', '/pedidos', { token: 'esto-no-es-un-jwt' });
    const vencido = jwt.sign({ id: usuario.id }, process.env.JWT_SECRET, { expiresIn: -60 });
    const expirado = await pedir('GET', '/pedidos', { token: vencido });

    assert.equal(invalido.status, 401);
    assert.equal(expirado.status, 401);
  });

  test('GET /api/auth/me devuelve el usuario del token y nunca la contraseña', async () => {
    const { token, usuario } = await crearUsuario();

    const conToken = await pedir('GET', '/auth/me', { token });
    const sinToken = await pedir('GET', '/auth/me');

    assert.equal(conToken.status, 200);
    assert.equal(conToken.body.data.id, usuario.id);
    assert.equal(conToken.body.data.email, usuario.email);
    assert.equal('password' in conToken.body.data, false);
    assert.equal(sinToken.status, 401);
  });
});

describe('POST /api/pedidos', () => {
  test('crea el pedido con el usuario del token y los datos reales del producto', async () => {
    const producto = await crearProducto({ nombre: 'Silla de roble', precio: 2500 });
    const { token, usuario } = await crearUsuario();

    // El body intenta pisar el usuario, el nombre y el precio: se ignoran.
    const { status, body } = await pedir('POST', '/pedidos', {
      token,
      body: {
        usuario: '507f1f77bcf86cd799439011',
        items: [{ producto: producto.id, cantidad: 2, nombre: 'Precio hackeado', precio: 1 }],
      },
    });

    assert.equal(status, 201);
    assert.equal(body.error, null);
    assert.equal(body.data.usuario, usuario.id);
    assert.equal(body.data.items[0].producto, producto.id);
    assert.equal(body.data.items[0].nombre, 'Silla de roble');
    assert.equal(body.data.items[0].precio, 2500);
    assert.equal(body.data.items[0].cantidad, 2);
    assert.equal(body.data.total, 5000);
    assert.ok(body.data.id);
    assert.ok(body.data.createdAt);
  });

  test('el total se calcula sumando todos los ítems', async () => {
    const silla = await crearProducto({ nombre: 'Silla', precio: 2500 });
    const mesa = await crearProducto({ nombre: 'Mesa', precio: 12000 });
    const { token } = await crearUsuario();

    const { status, body } = await pedir('POST', '/pedidos', {
      token,
      body: {
        items: [
          { producto: silla.id, cantidad: 2 },
          { producto: mesa.id, cantidad: 1 },
        ],
      },
    });

    assert.equal(status, 201);
    assert.equal(body.data.total, 17000);
  });

  test('datos inválidos responden 422 y un producto inexistente 404', async () => {
    const producto = await crearProducto();
    const { token } = await crearUsuario();
    const pedirPedido = (body) => pedir('POST', '/pedidos', { token, body });

    assert.equal((await pedirPedido({})).status, 422);
    assert.equal((await pedirPedido({ items: [] })).status, 422);
    assert.equal(
      (await pedirPedido({ items: [{ producto: 'no-es-un-id', cantidad: 1 }] })).status,
      422,
    );
    assert.equal(
      (await pedirPedido({ items: [{ producto: producto.id, cantidad: 0 }] })).status,
      422,
    );
    assert.equal(
      (await pedirPedido({ items: [{ producto: producto.id, cantidad: 1.5 }] })).status,
      422,
    );
    assert.equal(
      (await pedirPedido({ items: [{ producto: '507f1f77bcf86cd799439011', cantidad: 1 }] }))
        .status,
      404,
    );
  });
});

describe('GET /api/pedidos', () => {
  test('cada usuario ve solo sus propios pedidos', async () => {
    const producto = await crearProducto();
    const ana = await crearUsuario('ana@mail.com');
    const bruno = await crearUsuario('bruno@mail.com');

    const creado = await pedir('POST', '/pedidos', {
      token: ana.token,
      body: { items: [{ producto: producto.id, cantidad: 1 }] },
    });
    assert.equal(creado.status, 201);

    const deAna = await pedir('GET', '/pedidos', { token: ana.token });
    const deBruno = await pedir('GET', '/pedidos', { token: bruno.token });

    assert.equal(deAna.status, 200);
    assert.equal(deAna.body.data.length, 1);
    assert.equal(deAna.body.data[0].id, creado.body.data.id);
    assert.equal(deBruno.status, 200);
    assert.deepEqual(deBruno.body.data, []);
  });

  test('devuelve los pedidos del más nuevo al más viejo', async () => {
    const producto = await crearProducto();
    const { token } = await crearUsuario();

    const viejo = await pedir('POST', '/pedidos', {
      token,
      body: { items: [{ producto: producto.id, cantidad: 1 }] },
    });
    const nuevo = await pedir('POST', '/pedidos', {
      token,
      body: { items: [{ producto: producto.id, cantidad: 1 }] },
    });

    // Fechas fijas: no depende de la resolución del reloj.
    const porId = (id) => memoria.db.orders.find((o) => o.id === id);
    porId(viejo.body.data.id).createdAt = new Date('2026-01-01T00:00:00Z');
    porId(nuevo.body.data.id).createdAt = new Date('2026-02-01T00:00:00Z');

    const { status, body } = await pedir('GET', '/pedidos', { token });

    assert.equal(status, 200);
    assert.deepEqual(
      body.data.map((p) => p.id),
      [nuevo.body.data.id, viejo.body.data.id],
    );
  });
});
