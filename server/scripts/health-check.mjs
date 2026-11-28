// Diagnóstico automático del backend. No necesita credenciales ni muestra
// secretos: solo hace pedidos HTTP a la API.
//
// Uso:
//   node scripts/health-check.mjs                          → http://localhost:3000
//   node scripts/health-check.mjs https://TU-API.onrender.com
//   HEALTH_URL=https://TU-API.onrender.com npm run health
//
// Opcional: FRONTEND_URL=https://tu-app.vercel.app verifica que CORS acepte ese
// origen. HEALTH_TIMEOUT_MS cambia el tiempo máximo por pedido (60000 por
// defecto: Render puede tardar ~1 min en despertar el plan Free).
//
// Es de solo lectura: no crea ni modifica datos (los pedidos de login/escritura
// que hace son siempre rechazados a propósito). Para probar también el CRUD
// completo (alta, edición, baja) usá `npm run health:crud`.
// Código de salida: 0 si todo está OK, 1 si alguna comprobación falló.

const base = (process.argv[2] ?? process.env.HEALTH_URL ?? 'http://localhost:3000').replace(
  /\/+$/,
  '',
);
const api = `${base}/api`;
const frontendUrl = (process.env.FRONTEND_URL ?? '').replace(/\/+$/, '');
const timeoutMs = Number(process.env.HEALTH_TIMEOUT_MS) || 60000;

const resultados = [];

function register(ok, nombre, detalle = '') {
  resultados.push(ok);
  console.log(`${ok ? '[OK]   ' : '[ERROR]'} ${nombre}${detalle ? ` — ${detalle}` : ''}`);
}

async function pedir(ruta, headers = {}, { method = 'GET', cuerpo } = {}) {
  const inicio = Date.now();
  const res = await fetch(`${api}${ruta}`, {
    method,
    headers: { ...(cuerpo && { 'Content-Type': 'application/json' }), ...headers },
    body: cuerpo && JSON.stringify(cuerpo),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const body = await res.json().catch(() => null);
  return { res, body, ms: Date.now() - inicio };
}

const tieneFormato = (body) =>
  body !== null && typeof body === 'object' && 'data' in body && 'error' in body;

async function comprobar(nombre, fn) {
  try {
    const { ok, detalle } = await fn();
    register(ok, nombre, detalle);
  } catch (e) {
    const causa =
      e.name === 'TimeoutError'
        ? `sin respuesta en ${timeoutMs / 1000}s`
        : (e.cause?.code ?? e.message);
    register(false, nombre, causa);
  }
}

console.log('====================================');
console.log('HERMANOS JOTA - HEALTH CHECK');
console.log('====================================');
console.log(`Backend: ${base}`);
console.log('(si es Render plan Free, el primer pedido puede tardar ~1 min)\n');

let health = null;
let primerProductoId = null;

await comprobar('Backend disponible y /api/health responde', async () => {
  const r = await pedir('/health');
  health = r;
  const okFormato = tieneFormato(r.body);
  return {
    ok: okFormato && (r.res.status === 200 || r.res.status === 503),
    detalle: okFormato
      ? `HTTP ${r.res.status}, ${r.ms}ms`
      : `HTTP ${r.res.status} sin formato { data, error }`,
  };
});

await comprobar('Health: estado general "ok"', async () => {
  const d = health?.body?.data;
  return {
    ok: health?.res.status === 200 && d?.status === 'ok' && health.body.error === null,
    detalle: `HTTP ${health?.res.status}, status "${d?.status ?? 'desconocido'}", uptime ${d?.uptimeSeconds ?? '?'}s`,
  };
});

await comprobar('MongoDB conectado (verificado con ping)', async () => {
  const db = health?.body?.data?.database;
  return {
    ok: db?.status === 'connected',
    detalle:
      db?.status === 'connected'
        ? `ping ${db.responseTimeMs}ms`
        : `estado "${db?.status ?? 'desconocido'}"`,
  };
});

await comprobar('GET /api/productos', async () => {
  const { res, body, ms } = await pedir('/productos');
  const lista = body?.data;
  primerProductoId = Array.isArray(lista) ? (lista[0]?.id ?? lista[0]?._id ?? null) : null;
  const ok =
    res.status === 200 &&
    tieneFormato(body) &&
    body.error === null &&
    Array.isArray(lista) &&
    lista.length > 0;
  return {
    ok,
    detalle: ok
      ? `HTTP 200, ${lista.length} productos, ${ms}ms`
      : `HTTP ${res.status}${Array.isArray(lista) && lista.length === 0 ? ', catálogo vacío (¿falta correr el seed?)' : ', respuesta inesperada'}`,
  };
});

await comprobar('GET /api/productos/:id (detalle)', async () => {
  if (!primerProductoId) return { ok: false, detalle: 'no hay un producto para probar' };
  const { res, body } = await pedir(`/productos/${encodeURIComponent(primerProductoId)}`);
  const ok =
    res.status === 200 &&
    tieneFormato(body) &&
    body.error === null &&
    body.data &&
    typeof body.data === 'object';
  return { ok, detalle: `HTTP ${res.status}` };
});

await comprobar('GET /api/productos/:id inexistente → 404', async () => {
  const { res, body } = await pedir('/productos/000000000000000000000000');
  return {
    ok: res.status === 404 && body?.data === null && body?.error?.code === 'NOT_FOUND',
    detalle: `HTTP ${res.status}`,
  };
});

await comprobar('GET /api/productos/:id mal formado → 400', async () => {
  const { res, body } = await pedir('/productos/esto-no-es-un-id');
  return {
    ok: res.status === 400 && body?.data === null && body?.error?.code === 'BAD_REQUEST',
    detalle: `HTTP ${res.status}`,
  };
});

await comprobar('GET /api/opiniones', async () => {
  const { res, body, ms } = await pedir('/opiniones');
  const ok =
    res.status === 200 &&
    tieneFormato(body) &&
    body.error === null &&
    Array.isArray(body.data) &&
    body.data.length > 0;
  return {
    ok,
    detalle: ok
      ? `HTTP 200, ${body.data.length} opiniones, ${ms}ms`
      : `HTTP ${res.status}, respuesta inesperada`,
  };
});

await comprobar('Ruta inexistente → 404 con formato de error', async () => {
  const { res, body } = await pedir('/esta-ruta-no-existe');
  return {
    ok: res.status === 404 && body?.data === null && body?.error?.code === 'NOT_FOUND',
    detalle: `HTTP ${res.status}`,
  };
});

// --- Autenticación (solo lectura: el login con datos inválidos siempre se rechaza) ---
await comprobar('Login con credenciales inválidas → 401', async () => {
  const { res, body } = await pedir(
    '/auth/login',
    {},
    { method: 'POST', cuerpo: { email: 'health-check@invalido.test', password: 'no-existe-123' } },
  );
  return { ok: res.status === 401 && body?.data === null, detalle: `HTTP ${res.status}` };
});

if (frontendUrl) {
  await comprobar(`CORS acepta el origen ${frontendUrl}`, async () => {
    const { res } = await pedir('/health', { Origin: frontendUrl });
    const permitido = res.headers.get('access-control-allow-origin');
    return {
      ok: permitido === frontendUrl || permitido === '*',
      detalle: permitido
        ? `permite "${permitido}"`
        : 'el backend NO devolvió Access-Control-Allow-Origin (revisá CORS_ORIGIN)',
    };
  });
} else {
  console.log(
    '[----]  CORS no verificado — pasá FRONTEND_URL=https://tu-app.vercel.app para comprobarlo',
  );
}

const correctas = resultados.filter(Boolean).length;
console.log('\n------------------------------------');
console.log(`Resultado: ${correctas}/${resultados.length} comprobaciones correctas`);
console.log('------------------------------------');
process.exit(correctas === resultados.length ? 0 : 1);
