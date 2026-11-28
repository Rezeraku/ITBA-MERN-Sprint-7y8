import mongoose from 'mongoose';

// Tiempo máximo de espera para el ping a MongoDB. Corto a propósito: un health
// check que se cuelga no sirve (Render también corta los chequeos lentos).
const PING_TIMEOUT_MS = 2000;

function conTimeout(promesa, ms) {
  let timer;
  const limite = new Promise((_, reject) => {
    timer = setTimeout(
      () => reject(Object.assign(new Error('timeout'), { name: 'TimeoutError' })),
      ms,
    );
  });
  return Promise.race([promesa, limite]).finally(() => clearTimeout(timer));
}

// Verifica la base DE VERDAD: no alcanza con mirar el estado de la conexión de
// Mongoose, así que se le hace un ping. Solo devuelve "connected" si el ping
// respondió; cualquier otra cosa es "disconnected" o "unreachable".
//
// Nunca devuelve ni registra la URI, el nombre de la base ni mensajes del
// driver (pueden incluir hosts del cluster): solo el estado y el tipo de error.
async function comprobarMongo() {
  // readyState: 0 desconectado, 1 conectado, 2 conectando, 3 desconectando.
  if (mongoose.connection.readyState !== 1) return { status: 'disconnected' };

  const inicio = Date.now();
  try {
    await conTimeout(mongoose.connection.db.command({ ping: 1 }), PING_TIMEOUT_MS);
    return { status: 'connected', responseTimeMs: Date.now() - inicio };
  } catch (err) {
    console.warn(`[health] MongoDB no respondió al ping (${err.name})`);
    return { status: 'unreachable' };
  }
}

// GET /api/health
// 200 → { data: { status: 'ok', uptimeSeconds, timestamp, database }, error: null }
// 503 → mismo `data` (para poder diagnosticar) más `error`. Es la única
//       respuesta del proyecto con data y error a la vez: un health check que
//       falla tiene que decir QUÉ falló. Render usa el código 503 para marcar
//       el servicio como no saludable.
export async function getHealth(req, res) {
  const database = await comprobarMongo();
  const ok = database.status === 'connected';

  const data = {
    status: ok ? 'ok' : 'degraded',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    database,
  };

  if (ok) {
    return res.status(200).json({ data, error: null });
  }

  res.status(503).json({
    data,
    error: {
      message: 'No se pudo verificar la conexión con la base de datos.',
      code: 'SERVICE_UNAVAILABLE',
    },
  });
}
