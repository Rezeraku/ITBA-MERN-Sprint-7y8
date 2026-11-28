import bcrypt from 'bcrypt';
import User from '../models/User.js';
import { ApiError } from '../middleware/errorHandler.js';
import { firmarToken } from '../config/jwt.js';

const SALT_ROUNDS = 10;
const PASSWORD_MIN = 6;
const PASSWORD_MAX_BYTES = 72; // bcrypt ignora todo lo que pase de 72 bytes

// Hash de relleno: si el email no existe igual se hace una comparación, para
// que login tarde parecido con un email válido o inválido.
const HASH_DE_RELLENO = bcrypt.hashSync('no-es-una-contraseña-real', SALT_ROUNDS);

const normalizarEmail = (email) =>
  String(email ?? '')
    .trim()
    .toLowerCase();

function validarPassword(password) {
  if (typeof password !== 'string' || password.length < PASSWORD_MIN) {
    throw new ApiError(422, `La contraseña debe tener al menos ${PASSWORD_MIN} caracteres.`);
  }
  if (Buffer.byteLength(password) > PASSWORD_MAX_BYTES) {
    throw new ApiError(
      422,
      `La contraseña es demasiado larga (máximo ${PASSWORD_MAX_BYTES} bytes).`,
    );
  }
}

// POST /api/auth/register → 201 con el usuario (sin contraseña) | 409 si el email ya existe
export async function register(req, res) {
  const { nombre, apellido, email, telefono, password } = req.body ?? {};
  const emailNormalizado = normalizarEmail(email);

  validarPassword(password);

  if (await User.findOne({ email: emailNormalizado })) {
    throw new ApiError(409, 'Ese email ya está registrado.');
  }

  // La contraseña se hashea ANTES de guardar.
  const hash = await bcrypt.hash(password, await bcrypt.genSalt(SALT_ROUNDS));
  const user = new User({
    nombre,
    apellido,
    email: emailNormalizado,
    telefono,
    password: hash,
  });

  try {
    await user.save(); // datos inválidos → ValidationError → 422 (lo mapea errorHandler)
  } catch (err) {
    // Dos registros simultáneos con el mismo email: el índice único de MongoDB lo frena.
    if (err.code === 11000) throw new ApiError(409, 'Ese email ya está registrado.');
    throw err;
  }

  res.status(201).json({ data: user, error: null });
}

// POST /api/auth/login → 200 { data: { token, usuario }, error: null } | 401 credenciales inválidas
export async function login(req, res) {
  const { email, password } = req.body ?? {};

  // Solo texto: un objeto como { "$ne": "" } no puede usarse como filtro de MongoDB.
  if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
    throw new ApiError(400, 'Ingresá tu email y tu contraseña.');
  }

  const user = await User.findOne({ email: normalizarEmail(email) }).select('+password');
  const coincide = await bcrypt.compare(password, user?.password ?? HASH_DE_RELLENO);

  // Mismo mensaje si falla el email o la contraseña (no se revela cuál).
  if (!user || !coincide) throw new ApiError(401, 'Credenciales inválidas.');

  res.status(200).json({ data: { token: firmarToken(user), usuario: user }, error: null });
}

// GET /api/auth/me → el usuario del token.
// Usa req.user.id, que va a dejar el middleware de la etapa 2 (middleware/auth.js).
// Hasta que ese middleware exista, esta ruta todavía no se registra.
export async function getMe(req, res) {
  const user = await User.findById(req.user.id);
  if (!user) throw new ApiError(401, 'La cuenta ya no existe.');

  res.status(200).json({ data: user, error: null });
}

// PATCH /api/auth/me → actualiza el perfil y, opcionalmente, cambia la contraseña.
// La identidad siempre viene del token; el email no es editable desde este endpoint.
export async function updateMe(req, res) {
  const body = req.body;
  const camposPermitidos = new Set([
    'nombre',
    'apellido',
    'telefono',
    'passwordActual',
    'passwordNueva',
  ]);

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError(400, 'Enviá los datos de la cuenta que querés actualizar.');
  }
  if (Object.keys(body).some((campo) => !camposPermitidos.has(campo))) {
    throw new ApiError(400, 'Hay campos que no se pueden actualizar.');
  }

  const camposPerfil = ['nombre', 'apellido', 'telefono'];
  const actualizaPerfil = camposPerfil.some((campo) => Object.hasOwn(body, campo));
  const actualizaPassword =
    Object.hasOwn(body, 'passwordActual') || Object.hasOwn(body, 'passwordNueva');

  if (!actualizaPerfil && !actualizaPassword) {
    throw new ApiError(400, 'Enviá al menos un dato para actualizar.');
  }

  const user = await User.findById(req.user.id).select('+password');
  if (!user) throw new ApiError(401, 'La cuenta ya no existe.');
  const cambios = {};

  if (Object.hasOwn(body, 'nombre')) {
    if (typeof body.nombre !== 'string' || !body.nombre.trim()) {
      throw new ApiError(422, 'El nombre es obligatorio.');
    }
    cambios.nombre = body.nombre.trim();
  }

  if (Object.hasOwn(body, 'apellido')) {
    if (typeof body.apellido !== 'string' || !body.apellido.trim()) {
      throw new ApiError(422, 'El apellido es obligatorio.');
    }
    cambios.apellido = body.apellido.trim();
  }

  if (Object.hasOwn(body, 'telefono')) {
    if (
      typeof body.telefono !== 'string' ||
      (body.telefono.trim() && !/^[0-9+\s()-]{6,}$/.test(body.telefono.trim()))
    ) {
      throw new ApiError(422, 'Ese teléfono no parece válido.');
    }
    cambios.telefono = body.telefono.trim();
  }

  if (actualizaPassword) {
    if (
      typeof body.passwordActual !== 'string' ||
      !body.passwordActual ||
      typeof body.passwordNueva !== 'string'
    ) {
      throw new ApiError(422, 'Ingresá tu contraseña actual y la nueva contraseña.');
    }
    validarPassword(body.passwordNueva);

    if (!(await bcrypt.compare(body.passwordActual, user.password))) {
      throw new ApiError(422, 'La contraseña actual es incorrecta.');
    }

    cambios.password = await bcrypt.hash(body.passwordNueva, await bcrypt.genSalt(SALT_ROUNDS));
  }

  Object.assign(user, cambios);
  await user.save();
  res.status(200).json({ data: user, error: null });
}
