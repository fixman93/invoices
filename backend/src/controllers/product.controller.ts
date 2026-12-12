import type { Request, Response } from 'express';
import { getCompany } from '../middleware/loadCompany.js';
import { CategoryModel } from '../models/Category.js';
import { ProductModel } from '../models/Product.js';
import { ApiError } from '../utils/ApiError.js';

const findProduct = async (req: Request) => {
  const product = await ProductModel.findOne({ _id: req.params.productId, company: getCompany(req)._id });
  if (!product) {
    throw new ApiError(404, 'Proizvod nije pronađen');
  }
  return product;
};

/** A category id sent by the client must belong to the same company. */
const assertCategory = async (req: Request, category: unknown) => {
  if (category === null || category === undefined) return;
  if (!(await CategoryModel.exists({ _id: category, company: getCompany(req)._id }))) {
    throw new ApiError(400, 'Kategorija nije pronađena');
  }
};

export const listProducts = async (req: Request, res: Response): Promise<void> => {
  const products = await ProductModel.find({ company: getCompany(req)._id }).sort({ name: 1 });
  res.json({ success: true, message: 'OK', data: products });
};

export const createProduct = async (req: Request, res: Response): Promise<void> => {
  await assertCategory(req, (req.body as { category?: unknown }).category);
  const product = await ProductModel.create({ ...req.body, company: getCompany(req)._id });
  res.status(201).json({ success: true, message: 'Proizvod je dodat', data: product });
};

export const updateProduct = async (req: Request, res: Response): Promise<void> => {
  const product = await findProduct(req);
  await assertCategory(req, (req.body as { category?: unknown }).category);
  product.set(req.body);
  await product.save();
  res.json({ success: true, message: 'Proizvod je sačuvan', data: product });
};

export const deleteProduct = async (req: Request, res: Response): Promise<void> => {
  const product = await findProduct(req);
  await product.deleteOne();
  res.json({ success: true, message: 'Proizvod je obrisan' });
};

/** POST …/products/bulk-category – moves the selected products into a category (or out of it with `null`). */
export const bulkSetCategory = async (req: Request, res: Response): Promise<void> => {
  const { productIds, category } = req.body as { productIds: string[]; category: string | null };
  await assertCategory(req, category);
  const { modifiedCount, matchedCount } = await ProductModel.updateMany(
    { _id: { $in: productIds }, company: getCompany(req)._id },
    { $set: { category } },
  );
  res.json({ success: true, message: 'Proizvodi su premješteni', data: { matched: matchedCount, modified: modifiedCount } });
};

/** POST …/products/bulk-delete – deletes the selected products (issued invoices keep their copies). */
export const bulkDeleteProducts = async (req: Request, res: Response): Promise<void> => {
  const { productIds } = req.body as { productIds: string[] };
  const { deletedCount } = await ProductModel.deleteMany({ _id: { $in: productIds }, company: getCompany(req)._id });
  res.json({ success: true, message: 'Proizvodi su obrisani', data: { deleted: deletedCount } });
};
