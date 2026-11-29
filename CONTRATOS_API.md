# Contratos de la API y nombres — Sprint 7 y 8

Documento de la **etapa 0**: define qué endpoints, rutas y nombres usa todo el equipo, para que backend y frontend avancen en paralelo sin pisarse. Si algo cambia, se cambia **acá primero**.

## Estado de las etapas

| Etapa | Tema | Estado |
| --- | --- | --- |
| 0 | Contratos y nombres (este documento) | ✅ Hecha |
| 1 | Backend: usuarios y autenticación | ✅ Hecha |
| 2 | Backend: middleware JWT y pedidos | ✅ Hecha |
| 3 | Frontend: AuthContext y servicios | ✅ Hecha |
| 4 | Frontend: rutas protegidas y UI condicional | ✅ Hecha |
| 5 | Carrito y checkout | ✅ Hecha |
| 6 | Despliegue en producción | ⬜ |
| Extensión | Autorización de administración | ✅ Hecha |

## Endpoints de la API

| Método | Ruta | Acceso | Qué hace | Etapa |
| --- | --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Público | Crea el usuario con la contraseña hasheada | 1 ✅ |
| `POST` | `/api/auth/login` | Público | Valida credenciales y devuelve el JWT | 1 ✅ |
| `GET` | `/api/auth/me` | Token | Devuelve el usuario del token; sirve para validar la sesión | 2 ✅ |
| `PATCH` | `/api/auth/me` | Token | Actualiza nombre, apellido y teléfono; permite cambiar contraseña verificando la actual | Extensión ✅ |
| `POST` | `/api/pedidos` | Token | Crea un pedido asociado al usuario del token | 2 ✅ |
| `GET` | `/api/pedidos` | Token | Lista **solo** los pedidos del usuario del token | 2 ✅ |
| `GET` | `/api/productos` | Público | Lista el catálogo | Existente |
| `GET` | `/api/productos/:id` | Público | Devuelve el detalle de un producto | Existente |
| `POST` | `/api/productos` | Admin | Crea un producto | Extensión ✅ |
| `PUT` | `/api/productos/:id` | Admin | Actualiza un producto | Extensión ✅ |
| `DELETE` | `/api/productos/:id` | Admin | Elimina un producto | Extensión ✅ |

El middleware `middleware/auth.js` lee `Authorization: Bearer <token>`, verifica la firma con `JWT_SECRET` y deja `req.user` con el `id` del token. Responde 401 si falta, es inválido o venció.

El middleware `requireAdmin` se usa después de validar el JWT y consulta el rol actual del usuario en la base. No se confía en un rol enviado por el cliente ni incluido en el token. El registro asigna `role: "user"` y la API no permite modificar el rol.

### Formato de las respuestas

Todas llevan la misma forma: `{ "data": ..., "error": null }` si salió bien, o `{ "data": null, "error": { "message": "...", "code": "..." } }` si falló.

**Registro** — `POST /api/auth/register`

```json
// Body
{ "nombre": "Ana", "apellido": "Gómez", "email": "ana@mail.com", "telefono": "1155550000", "password": "clave-segura-1" }
// 201
{ "data": { "id": "...", "nombre": "Ana", "apellido": "Gómez", "email": "ana@mail.com", "telefono": "1155550000", "createdAt": "..." }, "error": null }
```

**Login** — `POST /api/auth/login`

```json
// Body
{ "email": "ana@mail.com", "password": "clave-segura-1" }
// 200
{ "data": { "token": "<JWT>", "usuario": { "id": "...", "nombre": "Ana", "email": "ana@mail.com", "role": "user" } }, "error": null }
```

**Crear pedido** — `POST /api/pedidos`

```json
// Body: el cliente manda solo producto y cantidad; el nombre y el precio los toma el backend de la base
{ "items": [{ "producto": "<id del producto>", "cantidad": 2 }] }
// 201
{ "data": { "id": "...", "usuario": "<id>", "items": [{ "producto": "<id>", "nombre": "...", "precio": 1000, "cantidad": 2 }], "total": 2000, "createdAt": "..." }, "error": null }
```

El usuario del pedido **siempre** sale de `req.user` (el token), nunca del body. El backend busca cada producto en la base, guarda su nombre y precio actuales y calcula el total; si un producto no existe responde 404.

**Listar mis pedidos** — `GET /api/pedidos`

```json
// 200: solo los pedidos del usuario del token, del más nuevo al más viejo
{ "data": [{ "id": "...", "usuario": "<id>", "items": [...], "total": 2000, "createdAt": "..." }], "error": null }
```

**Actualizar mi cuenta** — `PATCH /api/auth/me`

```json
// Body: enviar solo los datos que se desean actualizar.
// Para cambiar la contraseña también se requieren passwordActual y passwordNueva.
{ "nombre": "Ana María", "telefono": "1155550000", "passwordActual": "clave-anterior", "passwordNueva": "clave-nueva-segura" }
// 200
{ "data": { "id": "...", "nombre": "Ana María", "apellido": "Gómez", "email": "ana@mail.com", "telefono": "1155550000" }, "error": null }
```

La identidad siempre se obtiene del JWT. El email no se puede cambiar desde este endpoint. La contraseña actual se verifica antes de guardar una nueva y ninguna respuesta incluye el hash.

### Códigos de error

| Código HTTP | Cuándo | `error.code` |
| --- | --- | --- |
| `400` | Faltan email o contraseña en el login | `BAD_REQUEST` |
| `401` | Credenciales incorrectas; falta el token, es inválido o venció | `UNAUTHORIZED` |
| `403` | Usuario autenticado sin permisos de administrador | `FORBIDDEN` |
| `404` | Un producto del pedido ya no existe | `NOT_FOUND` |
| `409` | Email ya registrado | `CONFLICT` |
| `422` | Datos inválidos (contraseña corta, email mal formado, nombre vacío, pedido sin ítems o cantidades inválidas) | `VALIDATION_ERROR` |
| `422` | Contraseña actual incorrecta al actualizar la cuenta | `VALIDATION_ERROR` |

El token viaja en el encabezado `Authorization: Bearer <token>`.

## Modelos (MongoDB)

- **User**: `nombre`, `apellido`, `email` (único, en minúsculas), `telefono`, `role` (`user` por defecto o `admin`), `password` (hash de bcrypt; nunca sale en las respuestas), `createdAt`.
- **Order**: `usuario` (referencia a User), `items[]` (`producto` → referencia a Product, `nombre`, `precio`, `cantidad`), `total`, `createdAt`.

## Rutas del frontend

| Ruta | Acceso | Nota |
| --- | --- | --- |
| `/registro` | Público | `/register` redirige acá |
| `/login` | Público | Vuelve al destino guardado (`state.from`) o a `/perfil` |
| `/perfil` | 🔒 Sesión | `/cuenta` redirige acá |
| `/mis-pedidos` | 🔒 Sesión | Lista los pedidos del usuario |
| `/admin/productos`, `/admin/crear-producto`, `/admin/editar-producto/:id` | 🔒 Admin | Gestión del catálogo |

Sin sesión, las rutas protegidas redirigen a `/login`. Las rutas viejas (`/register`, `/cuenta`) pueden quedar como redirección.

## Nombres de archivos acordados

| Backend (`server/src/`) | Frontend (`client/src/`) |
| --- | --- |
| `models/User.js` ✅, `models/Order.js` ✅ | `context/AuthContext.js` ✅, `context/AuthProvider.jsx` ✅ |
| `controllers/authController.js` ✅, `controllers/orderController.js` ✅ | `services/authService.js` ✅ (`login`, `register`, `getMe`, `updateMe`) |
| `routes/auth.js` ✅, `routes/orders.js` ✅ | `services/orderService.js` ✅ (`crearPedido`, `getMisPedidos`) |
| `middleware/auth.js` ✅ | `components/auth/ProtectedRoute.jsx` ✅ |
| `config/jwt.js` ✅ | `pages/MisPedidos.jsx` ✅ |

## Variables de entorno

| Variable | Dónde | Descripción |
| --- | --- | --- |
| `MONGODB_URI` | Backend | Conexión a Atlas (ya existe) |
| `JWT_SECRET` | Backend | Secreto del JWT, mínimo 32 caracteres. El servidor **no arranca** si falta ✅ |
| `JWT_EXPIRES_IN` | Backend | Duración de la sesión (opcional, por defecto `7d`) |
| `CORS_ORIGIN` | Backend | URL del frontend (en producción, la de Vercel sin barra final) |
| `VITE_API_URL` | Frontend | URL de la API **con** `/api` (ej.: `https://<api>.onrender.com/api`) |

Convención del frontend: el JWT se guarda en `localStorage` con la clave `hermanos-jota-token` (`AUTH_TOKEN_KEY` en `services/api.js`). `api.js` lo envía como `Authorization: Bearer <token>` en todas las peticiones; `AuthProvider` lo valida con `GET /api/auth/me` al iniciar y lo borra al cerrar sesión o si el backend responde 401. Las claves viejas del mock (`usuarios`, `sesion`) se eliminan al arrancar la app.

## Administración de usuarios

El modelo `User` admite `role: "user"` o `role: "admin"`; el valor predeterminado es `"user"`. Para promover una cuenta ya registrada o quitarle el rol, ejecutar desde `server/`:

```bash
npm run make-admin -- ana@mail.com
npm run make-admin -- ana@mail.com --quitar
```

El comando requiere `MONGODB_URI` en el entorno (por ejemplo, en `server/.env`). No se crea un administrador automáticamente y no se debe habilitar la asignación del rol desde registro ni desde la API de perfil.
