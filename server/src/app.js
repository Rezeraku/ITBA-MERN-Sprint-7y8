import express from 'express';
import cors from 'cors';
import logger from './middleware/logger.js';
import router from './routes/products.js';
import opinionesRouter from './routes/opinions.js';
import healthRouter from './routes/health.js';
import authRouter from './routes/auth.js';
import ordersRouter from './routes/orders.js';
import notFound from './middleware/notFound.js';
import errorHandler from './middleware/errorHandler.js';

const app = express();

// CORS: solo se aceptan los orígenes listados en CORS_ORIGIN (separados por
// coma), p. ej. "http://localhost:5173,https://mi-app.vercel.app".
// Sin la variable, en desarrollo se acepta cualquier origen.
const allowedOrigins = (process.env.CORS_ORIGIN ?? '')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

// En desarrollo Vite puede cambiar de puerto (5174, 5175…) y el navegador trata
// "localhost" y "127.0.0.1" como orígenes distintos. Se aceptan ambos en local
// para no tener que editar CORS_ORIGIN cada vez. En producción sigue estricto.
const esDesarrollo = process.env.NODE_ENV !== 'production';
const esOrigenLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

app.use(
  cors({
    origin(origin, callback) {
      // Sin header Origin (curl, same-origin) o sin lista configurada: se deja pasar.
      if (!origin || allowedOrigins.length === 0) return callback(null, true);
      if (esDesarrollo && esOrigenLocal.test(origin)) return callback(null, true);
      callback(null, allowedOrigins.includes(origin));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  }),
);
app.use(logger);

// Límite explícito para el cuerpo de las peticiones
app.use(express.json({ limit: '100kb' }));

// Chequeo de salud: estado del servidor y de MongoDB (útil para probar el
// despliegue y como "Health Check Path" de Render).
app.use('/api/health', healthRouter);

// Rutas de la API
app.use('/api/productos', router);
app.use('/api/opiniones', opinionesRouter);
app.use('/api/auth', authRouter);
app.use('/api/pedidos', ordersRouter);

// Manejo de errores y rutas no encontradas (siempre al final)
app.use(notFound);
app.use(errorHandler);

export default app;
