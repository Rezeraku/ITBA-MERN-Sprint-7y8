// Tests de la etapa 1: registro, login y JWT. Corren sin MongoDB ni internet
// (base en memoria de helpers.js). Se ejecutan con `npm test`.
import { test, describe, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

process.env.JWT_SECRET = 'secreto-de-prueba-de-al-menos-32-caracteres-xxxxxxxx';

const { instalarBaseEnMemoria } = await import('./helpers.js');
const memoria = instalarBaseEnMemoria();
const { default: app } = await import('../src/app.js');
const { default: User } = await import('../src/models/User.js');
const { getMe } = await import('../src/controllers/authController.js');
const { assertJwtConfig } = await import('../src/config/jwt.js');
const jwt = (await import('jsonwebtoken')).default;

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

async function pedir(metodo, ruta, body) {
  const res = await fetch(`${base}${ruta}`, {
    method: metodo,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

const DATOS = {
  nombre: 'Ana',
  apellido: 'Gómez',
  email: 'Ana@Mail.com',
  telefono: '1155550000',
  password: 'clave-segura-1',
};

describe('POST /api/auth/register', () => {
  test('crea el usuario (201), guarda un hash bcrypt y no devuelve la contraseña', async () => {
    const { status, body } = await pedir('POST', '/auth/register', DATOS);

    assert.equal(status, 201);
    assert.equal(body.error, null);
    assert.equal(body.data.email, 'ana@mail.com');
    assert.equal('password' in body.data, false);

    const guardado = memoria.db.users[0].password;
    assert.match(guardado, /^\$2[aby]\$10\$/);
    assert.notEqual(guardado, DATOS.password);
  });

  test('email repetido → 409 (sin distinguir mayúsculas)', async () => {
    await pedir('POST', '/auth/register', DATOS);
    const { status, body } = await pedir('POST', '/auth/register', {
      ...DATOS,
      email: 'ANA@mail.com',
    });

    assert.equal(status, 409);
    assert.match(body.error.message, /ya está registrado/);
    assert.equal(memoria.db.users.length, 1);
  });

  test('datos inválidos → 422', async () => {
    const corta = await pedir('POST', '/auth/register', {
      ...DATOS,
      password: '123',
    });
    const email = await pedir('POST', '/auth/register', {
      ...DATOS,
      email: 'no-es-un-mail',
    });
    const sinNombre = await pedir('POST', '/auth/register', {
      ...DATOS,
      nombre: '',
    });

    assert.equal(corta.status, 422);
    assert.equal(email.status, 422);
    assert.equal(sinNombre.status, 422);
    assert.equal(memoria.db.users.length, 0);
  });
});

describe('POST /api/auth/login', () => {
  test('credenciales correctas → 200 con un token válido y el usuario (sin contraseña)', async () => {
    await pedir('POST', '/auth/register', DATOS);
    const { status, body } = await pedir('POST', '/auth/login', {
      email: 'ana@mail.com',
      password: DATOS.password,
    });

    assert.equal(status, 200);
    assert.equal(body.error, null);

    const payload = jwt.verify(body.data.token, process.env.JWT_SECRET);
    assert.deepEqual(Object.keys(payload).sort(), ['exp', 'iat', 'id', 'nombre']);
    assert.equal(payload.id, memoria.db.users[0].id);
    assert.equal(body.data.usuario.email, 'ana@mail.com');
    assert.equal('password' in body.data.usuario, false);
  });

  test('contraseña o email incorrectos → 401 con el mismo mensaje', async () => {
    await pedir('POST', '/auth/register', DATOS);
    const mal = await pedir('POST', '/auth/login', {
      email: 'ana@mail.com',
      password: 'otra-clave',
    });
    const noExiste = await pedir('POST', '/auth/login', {
      email: 'x@mail.com',
      password: 'otra-clave',
    });

    assert.equal(mal.status, 401);
    assert.equal(noExiste.status, 401);
    assert.equal(mal.body.error.message, 'Credenciales inválidas.');
    assert.equal(noExiste.body.error.message, mal.body.error.message);
  });

  test('un email que no es texto no se usa como filtro (anti inyección NoSQL) → 400', async () => {
    const { status } = await pedir('POST', '/auth/login', {
      email: { $ne: '' },
      password: 'x',
    });
    assert.equal(status, 400);
  });
});

describe('Configuración del JWT', () => {
  test('el servidor se niega a arrancar si falta JWT_SECRET o es demasiado corto', () => {
    const original = process.env.JWT_SECRET;
    try {
      delete process.env.JWT_SECRET;
      assert.throws(() => assertJwtConfig(), /JWT_SECRET no está definido/);
      process.env.JWT_SECRET = 'corto';
      assert.throws(() => assertJwtConfig(), /demasiado corto/);
    } finally {
      process.env.JWT_SECRET = original;
    }
  });
});

describe('getMe (controlador; la ruta se registra en la etapa 2)', () => {
  test('devuelve el usuario cuyo id viene en req.user', async () => {
    await pedir('POST', '/auth/register', DATOS);
    const id = memoria.db.users[0].id;
    let respuesta;
    const res = { status: () => ({ json: (cuerpo) => (respuesta = cuerpo) }) };

    await getMe({ user: { id } }, res);

    // Se serializa como lo hace Express al responder.
    const json = JSON.parse(JSON.stringify(respuesta.data));
    assert.equal(json.email, 'ana@mail.com');
    assert.equal('password' in json, false);
  });

  test('si la cuenta ya no existe → 401', async () => {
    await assert.rejects(
      () => getMe({ user: { id: '507f1f77bcf86cd799439011' } }, {}),
      (err) => err.statusCode === 401,
    );
  });
});

test('el modelo nunca expone la contraseña al serializarse', () => {
  const u = new User({ ...DATOS, password: 'hash-falso' });
  assert.equal(JSON.parse(JSON.stringify(u)).password, undefined);
});
