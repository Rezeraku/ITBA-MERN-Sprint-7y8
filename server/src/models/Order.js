import mongoose from 'mongoose';

// Un ítem guarda una "foto" del producto al momento de la compra: nombre y
// precio quedan fijos aunque después cambie el catálogo. El total se calcula
// en el backend, nunca se confía en el que mande el cliente.
const orderItemSchema = new mongoose.Schema(
  {
    producto: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'El producto del ítem es obligatorio.'],
    },
    nombre: {
      type: String,
      required: [true, 'El nombre del producto es obligatorio.'],
      trim: true,
    },
    precio: {
      type: Number,
      required: [true, 'El precio del producto es obligatorio.'],
      min: [0, 'El precio no puede ser negativo.'],
    },
    cantidad: {
      type: Number,
      required: [true, 'La cantidad es obligatoria.'],
      min: [1, 'La cantidad debe ser al menos 1.'],
      validate: {
        validator: Number.isInteger,
        message: 'La cantidad debe ser un número entero.',
      },
    },
  },
  { _id: false },
);

const orderSchema = new mongoose.Schema(
  {
    usuario: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'El usuario del pedido es obligatorio.'],
      index: true,
    },
    items: {
      type: [orderItemSchema],
      validate: {
        validator: (items) => Array.isArray(items) && items.length > 0,
        message: 'El pedido debe tener al menos un producto.',
      },
    },
    total: {
      type: Number,
      required: [true, 'El total del pedido es obligatorio.'],
      min: [0, 'El total no puede ser negativo.'],
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_doc, ret) => {
        delete ret._id;
        return ret;
      },
    },
  },
);

const Order = mongoose.models.Order ?? mongoose.model('Order', orderSchema);

export default Order;
