import { Router } from 'express';
import {
  getProductos,
  updateProducto,
  deleteProducto,
  getProductoById,
  createProducto,
} from '../controllers/productController.js';
import verifyToken, { requireAdmin } from '../middleware/auth.js';

const router = Router();

// El catálogo es público; escribir (alta, edición, baja) requiere ser admin.
router.get('/', getProductos);
router.get('/:id', getProductoById);
router.post('/', verifyToken, requireAdmin, createProducto);
router.put('/:id', verifyToken, requireAdmin, updateProducto);
router.delete('/:id', verifyToken, requireAdmin, deleteProducto);

export default router;
