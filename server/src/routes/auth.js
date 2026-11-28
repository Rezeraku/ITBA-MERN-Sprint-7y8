import { Router } from 'express';
import { register, login } from '../controllers/authController.js';

const router = Router();

router.post('/register', register);
router.post('/login', login);

// ETAPA 2: cuando exista middleware/auth.js, sumar la ruta del usuario del token:
//   import verifyToken from '../middleware/auth.js';
//   import { getMe } from '../controllers/authController.js';
//   router.get('/me', verifyToken, getMe);

export default router;
