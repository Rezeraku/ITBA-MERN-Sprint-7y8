import { Router } from 'express';
import verifyToken from '../middleware/auth.js';
import { createOrder, getMyOrders } from '../controllers/orderController.js';

const router = Router();

// Todas las rutas de pedidos exigen un JWT válido.
router.use(verifyToken);

router.post('/', createOrder);
router.get('/', getMyOrders);

export default router;
