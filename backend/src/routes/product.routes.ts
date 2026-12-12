import { Router } from 'express';
import {
  bulkDeleteProducts,
  bulkSetCategory,
  createProduct,
  deleteProduct,
  listProducts,
  updateProduct,
} from '../controllers/product.controller.js';
import { validate } from '../middleware/validate.js';
import { bulkCategorySchema, bulkDeleteSchema, productSchema, productUpdateSchema } from '../validators/product.validator.js';

const router = Router({ mergeParams: true });

router.get('/', listProducts);
router.post('/', validate(productSchema), createProduct);
router.post('/bulk-category', validate(bulkCategorySchema), bulkSetCategory);
router.post('/bulk-delete', validate(bulkDeleteSchema), bulkDeleteProducts);
router.patch('/:productId', validate(productUpdateSchema), updateProduct);
router.delete('/:productId', deleteProduct);

export default router;
