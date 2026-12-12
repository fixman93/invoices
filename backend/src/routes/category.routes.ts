import { Router } from 'express';
import { createCategory, deleteCategory, listCategories, updateCategory } from '../controllers/category.controller.js';
import { validate } from '../middleware/validate.js';
import { categorySchema, categoryUpdateSchema } from '../validators/category.validator.js';

const router = Router({ mergeParams: true });

router.get('/', listCategories);
router.post('/', validate(categorySchema), createCategory);
router.patch('/:categoryId', validate(categoryUpdateSchema), updateCategory);
router.delete('/:categoryId', deleteCategory);

export default router;
