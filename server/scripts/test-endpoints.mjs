// Prueba los endpoints de productos contra una URL (local o Render).
//
// Escribir productos ahora requiere ser administrador, así que el script
// necesita credenciales:
//
//   ADMIN_EMAIL=ana@mail.com ADMIN_PASSWORD=... npm run health:crud -- http://localhost:3000
//   ADMIN_TOKEN=<jwt> npm run health:crud -- https://TU-SERVICIO.onrender.com
//
// Crea un producto de prueba y lo borra al final: no deja basura en Atlas.

const base = (process.argv[2] ?? 'http://localhost:3000').replace(/\/+$/, '');
const api = `${base}/api/productos`;
const authApi = `${base}/api/auth`;
let fallos = 0;

const json = (res) => res.json().catch(() => ({}));

async function paso(nombre, fn) {
  try {
    const { ok, detalle } = await fn();
    console.log(`${ok ? '✅' : '❌'} ${nombre}${detalle ? ' — ' + detalle : ''}`);
    if (!ok) fallos++;
  } catch (e) {
    console.log(`❌ ${nombre} — ${e.message}`);
    fallos++;
  }
}

// Token de admin: se puede pasar ya emitido o pedirlo con email y contraseña.
async function obtenerToken() {
  if (process.env.ADMIN_TOKEN) return process.env.ADMIN_TOKEN;

  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error(
      'Faltan credenciales de admin: definí ADMIN_EMAIL y ADMIN_PASSWORD (o ADMIN_TOKEN).',
    );
  }

  const res = await fetch(`${authApi}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const body = await json(res);
  if (res.status !== 200 || !body.data?.token) {
    throw new Error(`No se pudo iniciar sesión como ${email} (status ${res.status}).`);
  }
  return body.data.token;
}

let token;
try {
  token = await obtenerToken();
} catch (e) {
  console.error(`❌ ${e.message}`);
  process.exit(1);
}
const authHeaders = { Authorization: `Bearer ${token}` };

let id;

console.log(`Probando ${base}\n(el primer request puede tardar ~50 s si Render estaba dormido)\n`);

await paso('GET /api/health', async () => {
  const res = await fetch(`${base}/api/health`);
  return { ok: res.status === 200, detalle: `status ${res.status}` };
});

await paso('0) POST /api/productos sin token → 401', async () => {
  const res = await fetch(api, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nombre: 'No debería crearse', precio: 1 }),
  });
  return { ok: res.status === 401, detalle: `status ${res.status}` };
});

await paso('1) GET /api/productos (listado)', async () => {
  const res = await fetch(api);
  const body = await json(res);
  const n = Array.isArray(body.data) ? body.data.length : 0;
  return { ok: res.status === 200 && n > 0, detalle: `status ${res.status}, ${n} productos` };
});

await paso('2) POST /api/productos (alta, admin)', async () => {
  const res = await fetch(api, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify({
      nombre: 'Producto de prueba (borrar)',
      precio: 1000,
      stock: 1,
      categoria: 'prueba',
    }),
  });
  const body = await json(res);
  id = body.data?.id;
  return { ok: res.status === 201 && !!id, detalle: `status ${res.status}, id ${id}` };
});

await paso('3) GET /api/productos/:id (detalle)', async () => {
  const res = await fetch(`${api}/${id}`);
  return { ok: res.status === 200, detalle: `status ${res.status}` };
});

await paso('4) PUT /api/productos/:id (edición, admin)', async () => {
  const res = await fetch(`${api}/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify({ precio: 2000 }),
  });
  const body = await json(res);
  return {
    ok: res.status === 200 && body.data?.precio === 2000,
    detalle: `status ${res.status}, precio ${body.data?.precio}`,
  };
});

await paso('5) DELETE /api/productos/:id (baja, admin)', async () => {
  const res = await fetch(`${api}/${id}`, { method: 'DELETE', headers: authHeaders });
  return { ok: res.status === 200, detalle: `status ${res.status}` };
});

await paso('Extra: GET con id borrado devuelve 404', async () => {
  const res = await fetch(`${api}/${id}`);
  return { ok: res.status === 404, detalle: `status ${res.status}` };
});

console.log(fallos === 0 ? '\n🎉 Todo OK' : `\n⚠️  ${fallos} prueba(s) fallaron`);
process.exit(fallos === 0 ? 0 : 1);
