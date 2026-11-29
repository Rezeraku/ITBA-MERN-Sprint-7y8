# 🪑 Mueblería Hermanos Jota — E-commerce artesanal

**Proyecto final — Full Stack Developer (MERN)**  
**ITBA Educación Ejecutiva — Sprint 7 y 8**

E-commerce completo para **Hermanos Jota**, una mueblería artesanal argentina. Los clientes pueden registrarse, iniciar sesión, armar su carrito y finalizar compras que quedan guardadas a su nombre. Los administradores gestionan el catálogo desde el mismo sitio.

## 🌐 Sitios desplegados

| | URL |
| --- | --- |
| 🖥️ **Frontend** (Vercel) | https://itba-mern-sprint-7y8.vercel.app/ |
| ⚙️ **API backend** (Render) | https://itba-mern-sprint-7y8.onrender.com/api/productos |
| 🩺 **Health check** | https://itba-mern-sprint-7y8.onrender.com/api/health |
| 📦 **Repositorio** | https://github.com/Rezeraku/ITBA-MERN-Sprint-7y8 |

> ⏳ El backend está en el plan gratuito de Render: si estuvo inactivo, la primera petición puede tardar hasta un minuto mientras el servidor se despierta.

---

## 👥 Equipo

| Integrante | GitHub |
| --- | --- |
| **Orodaz Mateo** | [@Rezeraku](https://github.com/Rezeraku) |
| **Sacca Jurado Maximo Julian** | [@maximosacca](https://github.com/maximosacca) |
| **Martin de Achaval** | [@martindeachaval](https://github.com/martindeachaval) |
| **Tomás Zambrano** | [@tommyrk](https://github.com/tommyrk) |
| **Franco Lugo** | [@RoBeeBot](https://github.com/RoBeeBot) |

---

## ✨ Funcionalidades

**Usuarios y sesión**

- Registro (`/registro`) con la contraseña hasheada con **bcrypt** en el backend.
- Login (`/login`) que valida contra MongoDB y devuelve un **JWT**.
- Sesión persistente: el token se guarda en `localStorage` y se valida con `GET /api/auth/me` al recargar.
- Logout que limpia el token y actualiza el estado global.
- Perfil editable (`/perfil`): nombre, apellido, teléfono y cambio de contraseña verificando la actual.

**Experiencia dinámica**

- Navegación condicional: el navbar cambia según haya sesión o no, y muestra el acceso de administración solo a admins.
- Rutas protegidas (`/perfil`, `/mis-pedidos`) con `<ProtectedRoute>`: sin sesión redirigen a `/login` y, al entrar, vuelven a la página original.
- Rutas de administración (`/admin/*`) con `<AdminRoute>`.

**Carrito y pedidos**

- Carrito global con **Context API** y persistencia en `localStorage`.
- "Finalizar compra" solo con sesión: el `POST /api/pedidos` viaja con `Authorization: Bearer <token>` y el pedido se asocia al usuario del token.
- El backend toma nombre y precio de cada producto desde la base y calcula el total (no confía en lo que manda el cliente).
- El carrito se vacía automáticamente tras un pedido exitoso y se redirige a `/mis-pedidos`.

**Catálogo**

- Listado y detalle de productos desde MongoDB.
- CRUD de productos para administradores (crear, editar, eliminar).
- Home con carrusel, destacados, opiniones, newsletter y páginas legales.

---

## 🏗️ Arquitectura

```text
ITBA-MERN-Sprint-7y8/
├── client/            → Frontend: React + Vite (desplegado en Vercel)
├── server/            → Backend: Node.js + Express + Mongoose (desplegado en Render)
├── postman/           → Colecciones para probar la API
├── CONTRATOS_API.md   → Endpoints, rutas y nombres acordados
├── HEALTH_CHECK.md    → Checklist de verificación local y en producción
└── README.md
```

```text
┌────────────────────────┐   HTTPS + JSON           ┌────────────────────────┐            ┌──────────────────┐
│  Frontend (React)      │   Authorization:         │  API (Express)         │  Mongoose  │  MongoDB Atlas   │
│  Vercel                │   Bearer <JWT>           │  Render                │ ─────────► │  users           │
│                        │ ───────────────────────► │                        │            │  products        │
│  AuthContext           │                          │  CORS → logger →       │ ◄───────── │  orders          │
│  CartContext           │ ◄─────────────────────── │  verifyToken →         │            │                  │
│  ProtectedRoute        │   { data, error }        │  controladores         │            │                  │
└────────────────────────┘                          └────────────────────────┘            └──────────────────┘
```

### Flujo de una petición protegida (ej. finalizar compra)

1. El usuario inicia sesión → `POST /api/auth/login` → el backend compara la contraseña con `bcrypt.compare` y firma un JWT con `JWT_SECRET`.
2. `AuthProvider` guarda el token en `localStorage` (clave `hermanos-jota-token`) y el usuario en el estado global.
3. Al finalizar la compra, `services/api.js` agrega `Authorization: Bearer <token>` y envía `POST /api/pedidos` con `{ items: [{ producto, cantidad }] }`.
4. El middleware `verifyToken` valida la firma y deja `req.user`. El controlador busca los productos en MongoDB, calcula el total y guarda el pedido con `usuario: req.user.id`.
5. La API responde `201` → el frontend vacía el carrito y navega a `/mis-pedidos`.
6. Si el token venció, la API responde `401` y el frontend cierra la sesión automáticamente.

---

## 🛠️ Stack tecnológico

| Capa | Tecnologías |
| --- | --- |
| **Frontend** | React 18, Vite, React Router, Context API, CSS3 |
| **Backend** | Node.js 20+, Express 5, Mongoose, bcrypt, jsonwebtoken, CORS, dotenv |
| **Base de datos** | MongoDB Atlas |
| **Despliegue** | Vercel (frontend), Render (backend), MongoDB Atlas (base) |
| **Calidad** | `node:test` (tests de backend), Prettier, scripts de health check |

---

## 🔌 API REST

Todas las respuestas tienen la forma `{ "data": ..., "error": null }` o `{ "data": null, "error": { "message", "code" } }`. El detalle de cada endpoint está en [`CONTRATOS_API.md`](./CONTRATOS_API.md).

| Método | Ruta | Acceso | Descripción |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Público | Estado del servidor y de MongoDB (200 / 503) |
| `POST` | `/api/auth/register` | Público | Crea un usuario (contraseña hasheada) |
| `POST` | `/api/auth/login` | Público | Valida credenciales y devuelve el JWT |
| `GET` | `/api/auth/me` | 🔒 Token | Devuelve el usuario del token |
| `PATCH` | `/api/auth/me` | 🔒 Token | Actualiza el perfil y/o la contraseña |
| `GET` | `/api/productos` | Público | Lista el catálogo |
| `GET` | `/api/productos/:id` | Público | Detalle de un producto |
| `POST` | `/api/productos` | 🔒 Admin | Crea un producto |
| `PUT` | `/api/productos/:id` | 🔒 Admin | Actualiza un producto |
| `DELETE` | `/api/productos/:id` | 🔒 Admin | Elimina un producto |
| `POST` | `/api/pedidos` | 🔒 Token | Crea un pedido a nombre del usuario del token |
| `GET` | `/api/pedidos` | 🔒 Token | Lista solo los pedidos del usuario del token |
| `GET` | `/api/opiniones` | Público | Opiniones de clientes |

---

## 🧭 Rutas del frontend

| Ruta | Acceso |
| --- | --- |
| `/`, `/productos`, `/productos/:id`, `/carrito`, `/contacto` | Público |
| `/terminos`, `/privacidad`, `/cambios-devoluciones` | Público |
| `/login`, `/registro` | Público (si ya hay sesión, redirigen) |
| `/perfil`, `/mis-pedidos` | 🔒 Sesión |
| `/admin/productos`, `/admin/crear-producto`, `/admin/editar-producto/:id` | 🔒 Admin |

---

## 🔐 Variables de entorno

Los secretos **nunca** se escriben en el código ni se suben al repositorio: en local van en archivos `.env` (ignorados por git) y en producción se cargan en el panel de cada plataforma. Hay plantillas en `server/.env.example` y `client/.env.example`.

**Backend (`server/.env` / Render)**

| Variable | Descripción |
| --- | --- |
| `MONGODB_URI` | Cadena de conexión de MongoDB Atlas |
| `JWT_SECRET` | Secreto para firmar los JWT (mínimo 32 caracteres; el servidor no arranca sin él) |
| `JWT_EXPIRES_IN` | Duración de la sesión (opcional, por defecto `7d`) |
| `CORS_ORIGIN` | URL(s) del frontend permitidas, separadas por coma y sin barra final |
| `NODE_ENV` | `production` en Render (activa el CORS estricto) |
| `PORT` | Solo en local; Render lo define automáticamente |

**Frontend (`client/.env` / Vercel)**

| Variable | Descripción |
| --- | --- |
| `VITE_API_URL` | URL base de la API **con** `/api` y sin barra final |

---

## 🚀 Instalación local

### Requisitos

- [Node.js](https://nodejs.org/) 20 o superior
- [Git](https://git-scm.com/)
- Una base en [MongoDB Atlas](https://www.mongodb.com/atlas) (o la URI que comparte el equipo)

### 1. Clonar el repositorio

```bash
git clone https://github.com/Rezeraku/ITBA-MERN-Sprint-7y8.git
cd ITBA-MERN-Sprint-7y8
```

### 2. Backend

```bash
cd server
npm install
cp .env.example .env    # completar MONGODB_URI y JWT_SECRET
npm run seed            # carga el catálogo inicial (solo la primera vez)
npm run dev
```

La API queda en `http://localhost:3000/api` (o el `PORT` que definas).

### 3. Frontend

En otra terminal:

```bash
cd client
npm install
cp .env.example .env    # VITE_API_URL=http://localhost:3000/api
npm run dev
```

La app queda en `http://localhost:5173`.

### 4. Crear un administrador (opcional)

Registrá una cuenta desde la web y después, desde `server/`:

```bash
npm run make-admin -- tu@mail.com
```

---

## 🧪 Pruebas y verificación

```bash
cd server && npm test                                                 # tests de auth, pedidos y admin
npm run health                                                        # health check del backend local (desde la raíz)
npm run health -- https://itba-mern-sprint-7y8.onrender.com           # health check del backend en Render
npm run check:frontend                                                # build, imports, imágenes y config de la API
```

También hay colecciones de Postman en [`postman/`](./postman) y un checklist manual completo en [`HEALTH_CHECK.md`](./HEALTH_CHECK.md).

---

## ☁️ Despliegue

| Pieza | Plataforma | Configuración |
| --- | --- | --- |
| Base de datos | MongoDB Atlas | Network Access abierto a `0.0.0.0/0` (Render no tiene IP fija) |
| Backend | Render (Web Service) | Root `server`, build `npm install`, start `npm start`, health check `/api/health` |
| Frontend | Vercel | Root `client`, preset Vite, build `npm run build`, output `dist` |

- `client/vercel.json` reescribe todas las rutas a `index.html` para que React Router funcione al recargar o entrar directo a `/perfil`.
- `VITE_API_URL` se lee **al compilar**: si cambia, hay que volver a desplegar el frontend.
- `CORS_ORIGIN` en Render debe coincidir exactamente con la URL de Vercel.

---

## 🧭 Decisiones de implementación

- **Hash con bcrypt** antes de guardar; el campo `password` tiene `select: false` y nunca sale en las respuestas.
- **JWT con payload mínimo** (`id` y `nombre`). El rol de admin se consulta en la base en cada petición, así un permiso revocado deja de valer al instante.
- **El usuario del pedido sale del token**, nunca del body; precios y total se calculan en el backend.
- **Context API** para autenticación y carrito, consumidos con los hooks `useAuth` y `useCart`.
- **Cliente HTTP único** (`client/src/services/api.js`): agrega el token, maneja timeouts, traduce errores y cierra la sesión ante un `401`.
- **Arranque que falla rápido**: el servidor no levanta si falta `MONGODB_URI` o `JWT_SECRET`.
- **CORS estricto en producción** a partir de `CORS_ORIGIN`; en desarrollo acepta cualquier `localhost`.

---

## 📚 Estado del proyecto

| Etapa | Tema | Estado |
| --- | --- | --- |
| 0 | Contratos y nombres | ✅ |
| 1 | Backend: usuarios y autenticación | ✅ |
| 2 | Backend: middleware JWT y pedidos | ✅ |
| 3 | Frontend: AuthContext y servicios | ✅ |
| 4 | Frontend: rutas protegidas y UI condicional | ✅ |
| 5 | Carrito y checkout | ✅ |
| 6 | Despliegue en producción | ✅ |
| Extensión | Administración del catálogo | ✅ |

---

*Proyecto desarrollado en el marco del curso Full Stack Developer — ITBA Educación Ejecutiva.*
