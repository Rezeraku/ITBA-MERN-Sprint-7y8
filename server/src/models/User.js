import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    nombre: {
      type: String,
      required: [true, 'El nombre es obligatorio.'],
      trim: true,
    },
    apellido: { type: String, trim: true, default: '' },
    email: {
      type: String,
      required: [true, 'El email es obligatorio.'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'El email no es válido.'],
    },
    telefono: { type: String, trim: true, default: '' },
    // Siempre se guarda el HASH de bcrypt, nunca la contraseña. `select: false`
    // evita que salga en las consultas si no se pide a propósito.
    password: {
      type: String,
      required: [true, 'La contraseña es obligatoria.'],
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_doc, ret) => {
        delete ret._id;
        delete ret.password; // el hash no sale nunca en las respuestas
        return ret;
      },
    },
  },
);

const User = mongoose.models.User ?? mongoose.model('User', userSchema);

export default User;
