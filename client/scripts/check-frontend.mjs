// Chequeos automáticos del frontend. No usa dependencias extra: solo Node.
//
// Uso (desde client/):
//   npm run check               → todo, incluido npm ci --dry-run y el build
//   npm run check -- --skip-build  → solo los chequeos de código (rápido)
//
// Qué NO puede comprobar (va en HEALTH_CHECK.md, a mano): cómo se ve y se
// comporta la app en un navegador, la consola del navegador, el despliegue.
// El chequeo de "estados de carga y error" es una heurística sobre el texto
// del código: sirve para detectar olvidos, no reemplaza probar la pantalla.

import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const clientRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(clientRoot, 'src');
const publicDir = join(clientRoot, 'public');
const serverData = resolve(clientRoot, '..', 'server', 'src', 'data');
const skipBuild = process.argv.includes('--skip-build');

let correctas = 0;
let total = 0;

function registrar(ok, nombre, detalle = []) {
  total++;
  if (ok) correctas++;
  console.log(`${ok ? '[OK]   ' : '[ERROR]'} ${nombre}`);
  for (const linea of detalle) console.log(`          · ${linea}`);
}

function archivos(dir, exts) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((nombre) => {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) return archivos(ruta, exts);
    return exts.some((e) => nombre.endsWith(e)) ? [ruta] : [];
  });
}

const leer = (ruta) => readFileSync(ruta, 'utf8');
const rel = (ruta) => relative(clientRoot, ruta).replaceAll('\\', '/');
const codigo = archivos(src, ['.js', '.jsx']);

console.log('====================================');
console.log('HERMANOS JOTA - CHEQUEO DEL FRONTEND');
console.log('====================================\n');

// 1) Dependencias y build ----------------------------------------------------
if (skipBuild) {
  console.log('[----]  Dependencias y build omitidos (--skip-build)');
} else {
  const ci = spawnSync('npm', ['ci', '--dry-run', '--ignore-scripts'], {
    cwd: clientRoot,
    shell: true,
    encoding: 'utf8',
  });
  registrar(
    ci.status === 0,
    'Dependencias consistentes con package-lock.json (npm ci --dry-run)',
    ci.status === 0 ? [] : [(ci.stderr || ci.stdout).trim().split('\n').slice(-3).join(' | ')],
  );

  const build = spawnSync('npm', ['run', 'build'], {
    cwd: clientRoot,
    shell: true,
    encoding: 'utf8',
  });
  registrar(
    build.status === 0,
    'Build de producción (npm run build)',
    build.status === 0
      ? []
      : [(build.stderr || build.stdout).trim().split('\n').slice(-6).join(' | ')],
  );
}

// 2) Imports relativos rotos -------------------------------------------------
// El build solo revisa lo que se alcanza desde main.jsx: esto revisa todo src/.
const reImport =
  /(?:import|export)\s[^'"`]*?from\s*['"](\.[^'"]+)['"]|import\s*['"](\.[^'"]+)['"]|import\(\s*['"](\.[^'"]+)['"]\s*\)/g;
const sufijos = ['', '.js', '.jsx', '.json', '.css', '/index.js', '/index.jsx'];
const rotos = [];
for (const archivo of codigo) {
  for (const m of leer(archivo).matchAll(reImport)) {
    const destino = m[1] ?? m[2] ?? m[3];
    const base = resolve(dirname(archivo), destino);
    const existe = sufijos.some((s) => existsSync(base + s) && statSync(base + s).isFile());
    if (!existe) rotos.push(`${rel(archivo)} importa "${destino}", que no existe`);
  }
}
registrar(rotos.length === 0, `Imports relativos (${codigo.length} archivos revisados)`, rotos);

// 3) Referencias a imágenes e íconos -----------------------------------------
const reAsset = /['"`(]\/((?:images|icons)\/[^'"`)\s?#$]+\.[a-z0-9]+)/gi;
const fuentesAssets = [
  ...codigo,
  join(clientRoot, 'index.html'),
  ...archivos(serverData, ['.js']),
].filter(existsSync);
const faltantes = [];
let referencias = 0;
for (const archivo of fuentesAssets) {
  const lineas = leer(archivo).split('\n');
  // Se ignoran líneas que son solo un ejemplo para el usuario (placeholder) o un comentario.
  const texto = lineas
    .filter((l) => !/placeholder\s*=/.test(l) && !/^\s*(\/\/|\*|\/\*)/.test(l))
    .join('\n');
  for (const m of texto.matchAll(reAsset)) {
    referencias++;
    if (!existsSync(join(publicDir, m[1]))) {
      faltantes.push(
        `${relative(resolve(clientRoot, '..'), archivo).replaceAll('\\', '/')} → /${m[1]} no existe en client/public`,
      );
    }
  }
}
registrar(
  faltantes.length === 0,
  `Imágenes e íconos referenciados existen (${referencias} referencias)`,
  faltantes,
);

// 4) Configuración de la API -------------------------------------------------
const apiJs = join(src, 'services', 'api.js');
const problemasApi = [];
if (!existsSync(apiJs)) {
  problemasApi.push('falta src/services/api.js');
} else {
  const texto = leer(apiJs);
  if (!texto.includes('import.meta.env.VITE_API_URL'))
    problemasApi.push('api.js no lee import.meta.env.VITE_API_URL');
  const fallback = texto.match(/VITE_API_URL\s*\?\?\s*['"]([^'"]+)['"]/);
  if (!fallback) problemasApi.push('api.js no define una URL por defecto para desarrollo');
  else if (!/\/api\/?$/.test(fallback[1]))
    problemasApi.push(`la URL por defecto "${fallback[1]}" no termina en /api`);
}
for (const archivo of codigo.filter((f) => !f.endsWith(join('services', 'api.js')))) {
  const texto = leer(archivo);
  if (/localhost|127\.0\.0\.1/.test(texto))
    problemasApi.push(`${rel(archivo)} tiene una URL local escrita a mano`);
  if (/\bfetch\s*\(/.test(texto))
    problemasApi.push(`${rel(archivo)} usa fetch directo: tiene que pasar por services/api.js`);
}
const reLlamada = /http\.(?:get|post|put|delete|patch)\(\s*[`'"]([^`'"]*)/g;
let llamadas = 0;
for (const archivo of archivos(join(src, 'services'), ['.js'])) {
  for (const m of leer(archivo).matchAll(reLlamada)) {
    llamadas++;
    if (!m[1].startsWith('/'))
      problemasApi.push(`${rel(archivo)}: la ruta "${m[1]}" tiene que empezar con /`);
    if (m[1].startsWith('/api'))
      problemasApi.push(
        `${rel(archivo)}: la ruta "${m[1]}" repite /api (la URL base ya lo incluye)`,
      );
  }
}
const envExample = join(clientRoot, '.env.example');
if (!existsSync(envExample)) {
  problemasApi.push('falta client/.env.example');
} else {
  const linea = leer(envExample)
    .split('\n')
    .find((l) => l.startsWith('VITE_API_URL='));
  if (!linea) problemasApi.push('.env.example no define VITE_API_URL');
  else if (!/\/api\/?$/.test(linea.trim()))
    problemasApi.push('VITE_API_URL de .env.example no termina en /api');
}
registrar(
  problemasApi.length === 0,
  `Configuración de la API: VITE_API_URL y prefijo /api (${llamadas} llamadas revisadas)`,
  problemasApi,
);

// 5) Rewrite para BrowserRouter en Vercel ------------------------------------
const vercel = join(clientRoot, 'vercel.json');
registrar(
  existsSync(vercel) && /index\.html/.test(leer(vercel)),
  'vercel.json redirige las rutas a index.html (recargar /productos/:id no da 404)',
);

// 6) Estados de carga y error (heurística) -----------------------------------
const usaDatos = /import\s*\{[^}]*\buse(?:ApiQuery|Productos|Producto|Opinions)\b[^}]*\}/;
const sinEstados = [];
let pantallasConDatos = 0;
for (const archivo of codigo.filter((f) => /[\\/](pages|components)[\\/]/.test(f))) {
  const texto = leer(archivo);
  if (!usaDatos.test(texto) || texto.includes('health-check: estados-opcionales')) continue;
  pantallasConDatos++;
  const tieneCarga = /\b(loading|cargando)\b/.test(texto);
  const tieneError = /\berror\b/.test(texto);
  if (!tieneCarga || !tieneError) {
    sinEstados.push(
      `${rel(archivo)} no maneja ${[!tieneCarga && 'carga', !tieneError && 'error'].filter(Boolean).join(' ni ')}`,
    );
  }
}
registrar(
  sinEstados.length === 0,
  `Pantallas que piden datos manejan carga y error (${pantallasConDatos} revisadas, heurística)`,
  sinEstados,
);

console.log('\n------------------------------------');
console.log(`Resultado: ${correctas}/${total} comprobaciones correctas`);
console.log('------------------------------------');
process.exit(correctas === total ? 0 : 1);
