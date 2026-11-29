import mongoose from 'mongoose';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import { ApiError } from '../middleware/errorHandler.js';

const MAX_ITEMS = 50;
const MAX_CANTIDAD = 999;

// Valida la forma del body y normaliza a [{ producto, cantidad }]. El nombre
// y el precio NUNCA se toman de acá: se leen de la base más abajo.
function leerItems(body) {
  const items = body?.items;

  if (!Array.isArray(items) || items.length === 0) {
    throw new ApiError(422, 'El pedido tiene que incluir al menos un producto.');
  }
  if (items.length > MAX_ITEMS) {
    throw new ApiError(422, `El pedido no puede tener más de ${MAX_ITEMS} ítems.`);
  }

  return items.map((item, indice) => {
    const producto = item?.producto;
    const cantidad = item?.cantidad;

    if (typeof producto !== 'string' || !mongoose.isValidObjectId(producto)) {
      throw new ApiError(422, `El producto del ítem ${indice + 1} no es válido.`);
    }
    if (!Number.isInteger(cantidad) || cantidad < 1) {
      throw new ApiError(
        422,
        `La cantidad del ítem ${indice + 1} debe ser un número entero mayor o igual a 1.`,
      );
    }
    if (cantidad > MAX_CANTIDAD) {
      throw new ApiError(
        422,
        `La cantidad del ítem ${indice + 1} no puede superar ${MAX_CANTIDAD}.`,
      );
    }

    return { producto, cantidad };
  });
}

// POST /api/pedidos (requiere token)
// El usuario sale SIEMPRE de req.user (el token), nunca del body.
export async function createOrder(req, res) {
  const items = leerItems(req.body);

  // Se busca cada producto una sola vez, aunque venga repetido en el pedido.
  const ids = [...new Set(items.map((item) => item.producto))];
  const productos = await Promise.all(ids.map((id) => Product.findById(id)));
  const porId = new Map(
    productos.filter(Boolean).map((producto) => [String(producto._id ?? producto.id), producto]),
  );

  if (porId.size !== ids.length) {
    throw new ApiError(404, 'Uno de los productos del pedido ya no está disponible.');
  }

  const itemsPedido = items.map(({ producto, cantidad }) => {
    const encontrado = porId.get(producto);
    return {
      producto: encontrado._id ?? encontrado.id,
      nombre: encontrado.nombre,
      precio: encontrado.precio,
      cantidad,
    };
  });

  // Redondeo a centavos para no arrastrar errores de punto flotante.
  const total =
    Math.round(itemsPedido.reduce((suma, i) => suma + i.precio * i.cantidad, 0) * 100) / 100;

  const pedido = new Order({
    usuario: req.user.id,
    items: itemsPedido,
    total,
  });

  await pedido.save();

  res.status(201).json({ data: pedido, error: null });
}

// GET /api/pedidos (requiere token)
// Devuelve solo los pedidos del usuario autenticado, del más nuevo al más viejo.
export async function getMyOrders(req, res) {
  const pedidos = await Order.find({ usuario: req.user.id }).sort({ createdAt: -1 });

  res.status(200).json({ data: pedidos, error: null });
}
