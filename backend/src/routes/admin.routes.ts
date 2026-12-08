import { Router } from 'express';
import { listUsers, setUserPassword } from '../controllers/admin.controller.js';
import { requireAdmin } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { setPasswordSchema } from '../validators/admin.validator.js';

const router = Router();

router.use(requireAdmin);
router.get('/users', listUsers);
router.patch('/users/:userId/password', validate(setPasswordSchema), setUserPassword);

export default router;
