import { http } from './api';

// POST /api/pedidos → crea el pedido del usuario del token.
// `items` es [{ producto: '<id>', cantidad: 2 }]; el backend toma el nombre y
// el precio del catálogo y calcula el total.
export function crearPedido(items, options) {
  return http.post('/pedidos', { items }, options);
}

// GET /api/pedidos → pedidos del usuario autenticado, del más nuevo al más viejo.
export function getMisPedidos(options) {
  return http.get('/pedidos', options);
}
