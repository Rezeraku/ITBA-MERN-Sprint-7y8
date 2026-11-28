import { Router } from 'express';
import { register, login, getMe, updateMe } from '../controllers/authController.js';
import verifyToken from '../middleware/auth.js';

const router = Router();

router.post('/register', register);
router.post('/login', login);

// Devuelve el usuario del token; se usa al recargar la app para validar la sesión.
router.get('/me', verifyToken, getMe);
router.patch('/me', verifyToken, updateMe);

export default router;
