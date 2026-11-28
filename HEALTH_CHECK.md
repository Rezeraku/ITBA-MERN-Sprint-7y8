# Health Check — Hermanos Jota

Revisión sistemática del proyecto: qué se comprueba solo, qué hay que mirar a mano y cómo saber si está bien.

> Todas las casillas están **sin marcar** a propósito. Se marcan solo después de comprobar el ítem, y se anota en el [registro](#registro-de-ejecución) quién, cuándo y contra qué URL.

## 1. Cómo ejecutar las comprobaciones automáticas

Desde la raíz del repo (las dependencias de `server/` y `client/` tienen que estar instaladas con `npm install`).

| Qué | Comando | Qué hace |
| --- | --- | --- |
| Backend local | `npm run health` | Diagnóstico de solo lectura contra `http://localhost:3000` |
| Backend en Render | `npm run health -- https://TU-SERVICIO.onrender.com` | Lo mismo contra el despliegue (el primer pedido puede tardar ~1 min si Render dormía el servicio) |
| Backend + CORS | `FRONTEND_URL=https://tu-app.vercel.app npm run health -- https://TU-SERVICIO.onrender.com` | Además verifica que CORS acepte el dominio de Vercel |
| CRUD completo | `npm run health:crud -- https://TU-SERVICIO.onrender.com` | Crea un producto de prueba, lo edita y lo borra (no deja datos) |
| Tests | `cd server && npm test` | 10 tests de autenticación del backend (registro, login, JWT); el resto del proyecto todavía no tiene tests |
| Frontend (código) | `npm run check:frontend` | `npm ci --dry-run`, build de producción, imports, imágenes, configuración de la API, estados de carga/error |
| Frontend rápido | `npm run check:frontend -- --skip-build` | Igual, sin dependencias ni build |
| Formato | `npm run format:check` (con `npm install` en la raíz) | Prettier compartido |

El backend local tiene que estar levantado (`cd server && npm run dev`) para `npm run health`. En PowerShell, la variable se pasa así: `$env:FRONTEND_URL="https://..."; npm run health -- https://...`.

### Cómo leer los resultados

- `[OK]` la comprobación pasó. `[ERROR]` falló y la línea dice por qué. `[----]` no se verificó (falta un dato, por ejemplo `FRONTEND_URL`).
- Los scripts terminan con código `0` si todo pasó y `1` si algo falló.
- **Un "OK" automático no reemplaza lo manual**: el script no ve la pantalla, la consola del navegador ni la configuración de Vercel, Render o Atlas.
- `/api/health` responde **200** con `status: "ok"` solo si MongoDB contestó a un ping. Si no, responde **503** con `status: "degraded"` y `database.status`:
  - `disconnected`: el backend arrancó pero no hay conexión con Atlas.
  - `unreachable`: había conexión pero el ping no respondió en 2 s.

## 2. Checklist

Cada ítem indica si es **Auto** (lo cubre un script), **Manual** o **Mixto**.

### A. Infraestructura y despliegue

- [ ] **A1 · GitHub actualizado** · *Manual* — Qué verificar: la rama desplegada tiene los últimos cambios (`git status` limpio, `git log origin/<rama>`). **Aprobado si:** no hay commits locales sin subir y Render y Vercel despliegan ese último commit.
- [ ] **A2 · Frontend desplegado en Vercel** · *Mixto* — Qué verificar: `Root Directory = client`, build verde, la URL pública abre. **Aprobado si:** la URL carga la página principal y `npm run check:frontend` pasa.
- [ ] **A3 · Backend desplegado en Render** · *Auto* — Qué verificar: `npm run health -- <URL de Render>`. **Aprobado si:** el resultado es `N/N` correctas.
- [ ] **A4 · Variables de entorno configuradas** · *Manual* — Qué verificar: en Render `MONGODB_URI`, `NODE_ENV=production`, `CORS_ORIGIN`; en Vercel `VITE_API_URL` (con `/api` al final). **Aprobado si:** las cuatro existen y ninguna tiene valores de ejemplo.
- [ ] **A5 · Sin secretos en el repositorio** · *Manual* — Qué verificar: `git ls-files | grep -i "\.env"` y `git log -p -S"mongodb+srv://" --all`. **Aprobado si:** solo aparecen archivos `.env.example` y ninguna URI con usuario y contraseña en el historial.
- [ ] **A6 · El backend inicia correctamente** · *Mixto* — Qué verificar: logs de Render. **Aprobado si:** se ven "Conectado a MongoDB" y "Servidor escuchando en puerto" sin errores posteriores.
- [ ] **A7 · Conexión con MongoDB Atlas** · *Auto* — Qué verificar: `database.status` de `/api/health`. **Aprobado si:** es `connected` (ping verificado) en el despliegue.
- [ ] **A8 · Acceso de red en Atlas** · *Manual* — Qué verificar: *Network Access* de Atlas. **Aprobado si:** Render puede conectarse (Render no tiene IP fija; ver F6).

### B. Backend y API

- [ ] **B1 · Health Check disponible** · *Auto* — `GET /api/health` devuelve 200 y `{ data, error: null }` con `status`, `uptimeSeconds`, `timestamp` y `database`. **Aprobado si:** sin base de datos devuelve 503 y nunca dice `connected`.
- [ ] **B2 · Productos** · *Auto* — `GET /api/productos` y `GET /api/productos/:id`. **Aprobado si:** 200, array no vacío, detalle con el mismo formato.
- [ ] **B3 · Opiniones** · *Auto* — `GET /api/opiniones`. **Aprobado si:** 200 y array no vacío. **Nota:** hoy las opiniones salen de un archivo (`server/src/data/opiniones.js`), no de MongoDB; ver hallazgos.
- [ ] **B4 · Códigos HTTP** · *Auto* — 200 listado y detalle, 404 id inexistente y ruta inexistente, 400 id mal formado, 503 salud degradada (y 201/200/200 en el CRUD con `health:crud`). **Aprobado si:** el script no marca errores.
- [ ] **B5 · Manejo de errores** · *Mixto* — Auto: 404 y 400. Manual: un `POST /api/productos` inválido devuelve 422 con mensaje claro, y un error 500 no muestra detalles internos. **Aprobado si:** los mensajes están en español y sin trazas.
- [ ] **B6 · Formato `{ data, error }`** · *Auto* — Todas las respuestas incluyen ambas claves. **Aprobado si:** el script no marca errores. Única excepción documentada: el 503 de `/api/health` trae `data` y `error` a la vez, para poder diagnosticar.
- [ ] **B7 · Logging** · *Manual* — Qué verificar: logs de Render o de la terminal. **Aprobado si:** cada pedido aparece en una sola línea con timestamp, método, URL, status y duración.
- [ ] **B8 · CORS** · *Mixto* — Auto con `FRONTEND_URL=...`. Manual: sin errores de CORS en la consola del sitio publicado. **Aprobado si:** el origen de Vercel está permitido y uno ajeno no.
- [ ] **B9 · CRUD completo** · *Auto* — `npm run health:crud -- <URL>`. **Aprobado si:** alta, detalle, edición y baja pasan y el producto de prueba queda borrado.
- [ ] **B10 · Registro y login** · *Mixto* — Auto: `npm run health` comprueba que un login inválido devuelve 401. Manual: colección de Postman de `postman/` (registro 201, email repetido 409, login 200 con token, contraseña errónea 401). **Aprobado si:** todo pasa y en Atlas la contraseña del usuario es un hash (empieza con `$2`).

### C. Frontend

Se prueba en el sitio publicado, con la consola del navegador abierta.

- [ ] **C1 · Página principal** · *Manual* — **Aprobado si:** carga hero, productos destacados, opiniones y newsletter sin elementos rotos.
- [ ] **C2 · Navegación** · *Manual* — **Aprobado si:** todos los enlaces del menú y del pie funcionan, una ruta inexistente muestra la página 404 y recargar en `/productos/<id>` no da 404 de Vercel.
- [ ] **C3 · Listado de productos** · *Manual* — **Aprobado si:** `/productos` muestra todo el catálogo que hay en la base.
- [ ] **C4 · Detalle de producto** · *Manual* — **Aprobado si:** galería, precio, stock, especificaciones y carruseles de relacionados funcionan; un id inexistente muestra "No encontramos ese producto".
- [ ] **C5 · Imágenes** · *Mixto* — Auto: las rutas `/images` e `/icons` referenciadas existen. Manual: ninguna imagen se ve rota. **Aprobado si:** ambos.
- [ ] **C6 · Opiniones** · *Manual* — **Aprobado si:** aparecen las opiniones y, con el backend apagado, se muestra el mensaje de error y no una pantalla en blanco.
- [ ] **C7 · Carrito** · *Manual* — **Aprobado si:** agregar, cambiar cantidad (respetando el stock), quitar y vaciar funcionan, y el carrito se conserva al recargar.
- [ ] **C8 · Contador del carrito** · *Manual* — **Aprobado si:** el número del encabezado coincide con la suma de cantidades en todas las pantallas.
- [ ] **C9 · Formularios** · *Manual* — Contacto, registro, login, edición de cuenta y alta/edición de producto en admin. **Aprobado si:** envían y muestran el mensaje de éxito.
- [ ] **C10 · Validaciones** · *Manual* — **Aprobado si:** campos vacíos, email inválido y mensaje corto muestran errores claros y no envían.
- [ ] **C11 · Estados de carga y error** · *Mixto* — Auto (heurística): las pantallas que piden datos contemplan carga y error. Manual: con el backend apagado (o DevTools en modo sin conexión) aparece un mensaje con "Reintentar". **Aprobado si:** ambos.
- [ ] **C12 · Consola del navegador** · *Manual* — **Aprobado si:** al recorrer el sitio no hay errores en rojo (los avisos de extensiones del navegador no cuentan).

### D. Integración

- [ ] **D1 · URL correcta del backend** · *Mixto* — Auto: `api.js` usa `VITE_API_URL` y no hay URLs locales escritas a mano. Manual: en DevTools → Network, los pedidos del sitio publicado van a Render y no a `localhost`. **Aprobado si:** ambos.
- [ ] **D2 · Prefijo `/api`** · *Auto* — **Aprobado si:** `npm run check:frontend` no marca errores y los pedidos reales de Network empiezan con `/api/`.
- [ ] **D3 · Datos provenientes de MongoDB** · *Manual* — Crear un producto desde el sitio publicado. **Aprobado si:** aparece en el catálogo y en Atlas (Data Explorer) y sigue ahí después de reiniciar el servicio en Render.
- [ ] **D4 · Manejo de errores de conexión** · *Manual* — **Aprobado si:** con el backend caído el frontend muestra errores amigables y no mensajes técnicos.
- [ ] **D5 · Ventana de incógnito** · *Manual* — **Aprobado si:** el sitio funciona sin datos previos de localStorage (carrito vacío, sin sesión).

### E. Calidad del código

- [ ] **E1 · Organización de componentes** · *Manual* — **Aprobado si:** los componentes están agrupados por área (`layout`, `products`, `home`, `cart`, `contact`, `ui`, `admin`) y respetan la nomenclatura de la consigna (Navbar, ProductList, ProductDetail, ContactForm).
- [ ] **E2 · Servicios HTTP** · *Auto* — **Aprobado si:** `npm run check:frontend` confirma que no hay `fetch` fuera de `services/api.js`.
- [ ] **E3 · Hooks y contextos** · *Manual* — **Aprobado si:** el carrito se consume con `useCart`, los datos con `useApiQuery` y no hay prop drilling del carrito.
- [ ] **E4 · Código duplicado** · *Manual* — **Aprobado si:** no hay componentes o funciones repetidos que convenga unificar.
- [ ] **E5 · Dependencias** · *Manual* — `npm outdated` y `npm audit` en `server/` y `client/` (nunca `npm audit fix --force`). **Aprobado si:** no quedan vulnerabilidades altas o críticas sin evaluar y no hay paquetes sin uso (ver hallazgos).
- [ ] **E6 · Build de producción** · *Auto* — **Aprobado si:** `npm run check:frontend` pasa el paso de build.
- [ ] **E7 · Tests** · *Auto* — `cd server && npm test`. **Aprobado si:** pasan los 10 tests de autenticación (registro, hash, email repetido, login, JWT, `JWT_SECRET`). Limitación: usan una base en memoria, no MongoDB real. El frontend todavía no tiene tests.
- [ ] **E8 · Formato de código** · *Auto* — **Aprobado si:** `npm run format:check` dice que todos los archivos cumplen Prettier.

### F. Seguridad

- [ ] **F1 · Credenciales protegidas** · *Manual* — **Aprobado si:** `.env` está en `.gitignore`, no está en el historial y la contraseña de Atlas no se compartió por chats ni capturas. Si alguna vez se filtró, rotarla.
- [ ] **F2 · Variables de entorno** · *Manual* — **Aprobado si:** los valores reales viven solo en Render y Vercel; el repo trae únicamente `.env.example` con datos de ejemplo.
- [ ] **F3 · Contraseñas** · *Mixto* — **Aprobado si:** en Atlas las contraseñas están hasheadas con bcrypt (`$2...`), ninguna respuesta de la API las incluye y `JWT_SECRET` tiene al menos 32 caracteres aleatorios y es distinto en local y producción. Mientras no se haga la etapa 3, el login del frontend sigue siendo un mock (usuarios y contraseñas en texto plano en `localStorage`): no apto para producción.
- [ ] **F4 · Permisos de MongoDB** · *Manual* — **Aprobado si:** el usuario de la app en Atlas tiene rol `readWrite` solo sobre la base del proyecto, no `atlasAdmin`.
- [ ] **F5 · Configuración de CORS** · *Mixto* — **Aprobado si:** `CORS_ORIGIN` en producción lista solo el dominio de Vercel (no queda abierto a cualquiera) y `FRONTEND_URL=... npm run health` pasa.
- [ ] **F6 · Acceso a la base de datos** · *Manual* — **Aprobado si:** se decidió y documentó el acceso de red de Atlas. `0.0.0.0/0` es lo que necesita Render Free; se compensa con contraseña fuerte y permisos mínimos (F4).
- [ ] **F7 · Rutas de escritura y admin** · *Manual* — **Aprobado si:** se documenta que hoy `POST/PUT/DELETE /api/productos` y `/admin/*` no piden autenticación (ver hallazgos); el plan de Sprint 7 y 8 no lo incluye.

## 3. Hallazgos de la revisión (código, sin ejecutar contra Atlas)

1. **Opiniones estáticas:** `GET /api/opiniones` lee `server/src/data/opiniones.js`, no MongoDB. Funciona, pero no persiste ni se administra. Decisión pendiente del equipo.
2. **Escritura sin autenticación:** cualquiera con la URL de la API puede crear, editar o borrar productos, y las rutas `/admin/*` del frontend no están protegidas. Aceptable para la consigna; no para producción.
3. **Login del frontend simulado:** contraseñas en texto plano en `localStorage` (documentado en `useAuth.js`). El backend de autenticación ya existe (etapa 1); se conecta en la etapa 3.
4. **Dependencias sin uso aparente:** `client/package.json` incluye `typescript` y `@types/*`, pero el proyecto no tiene archivos `.ts` ni `tsconfig`. Verificar antes de quitarlas.
5. **Pocos tests:** el backend tiene 10 tests de autenticación; el resto del backend y todo el frontend no tienen tests.
6. **`npm audit` en `server/`:** `body-parser` (dependencia de Express, vulnerabilidad alta, corregible con `npm audit fix` sin `--force`) y `braces` a través de `nodemon` 1.x (solo desarrollo; se resuelve actualizando `nodemon` en `devDependencies`). No se aplicó ningún arreglo automático.
7. **Puertos:** el código usa `3001` por defecto, mientras que el `.env` local y los scripts usan `3000`. No rompe nada si el `.env` está bien configurado.

## 4. Diagnóstico de errores comunes

| Síntoma | Causa probable | Qué hacer |
| --- | --- | --- |
| `ECONNREFUSED` en todos los chequeos | El backend no está levantado o la URL/puerto es otro | `cd server && npm run dev`; revisar el puerto del `.env` |
| `sin respuesta en 60s` en Render | El plan Free estaba dormido o el deploy falló | Reintentar; mirar los logs de Render |
| Health 503, `disconnected` | `MONGODB_URI` mal escrita o Atlas bloquea la IP | Revisar la variable en Render y *Network Access* en Atlas |
| Health 503, `unreachable` | Atlas lento o con la conexión cortada | Reintentar; revisar el estado del cluster en Atlas |
| `/api/productos` devuelve 500 pero opiniones funciona | La base no responde (opiniones no usa MongoDB) | Revisar `database.status` de `/api/health` |
| Catálogo vacío | Falta cargar los datos iniciales | `cd server && npm run seed` (una vez, contra la base correcta) |
| CORS: "no devolvió Access-Control-Allow-Origin" | `CORS_ORIGIN` no incluye el dominio de Vercel, o tiene barra final | Corregir la variable en Render y redeployar |
| El backend no arranca: "JWT_SECRET no está definido" (o "demasiado corto") | Falta la variable o tiene menos de 32 caracteres | Cargarla en `server/.env` y en Render |
| Login siempre da "Credenciales inválidas" | El usuario se creó en otra base (local vs. Atlas) o la contraseña es otra | Verificar `MONGODB_URI` y registrar el usuario en esa base |
| El sitio publicado pide datos a `localhost` | Falta `VITE_API_URL` en Vercel (las variables `VITE_` se leen al construir) | Definirla y volver a desplegar el frontend |
| 404 al recargar `/productos/123` en Vercel | Falta `client/vercel.json` | Verificar que esté subido |
| `npm run check:frontend` falla en "Imágenes" | Una ruta apunta a un archivo que no está en `client/public` | Corregir la ruta o agregar el archivo |

## Registro de ejecución

| Fecha | Quién | Backend probado | Frontend probado | Resultado automático | Ítems manuales completados | Observaciones |
| --- | --- | --- | --- | --- | --- | --- |
|  |  |  |  |  |  |  |
