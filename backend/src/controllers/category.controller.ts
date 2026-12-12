import type { Request, Response } from 'express';
import { Types } from 'mongoose';
import { getCompany } from '../middleware/loadCompany.js';
import { CATEGORY_COLLATION, CATEGORY_COLORS, CategoryModel } from '../models/Category.js';
import { ProductModel } from '../models/Product.js';
import { ApiError } from '../utils/ApiError.js';

/** Order for automatic colours – neighbours differ as much as possible (no orange right after red). */
const AUTO_COLOR_ORDER: (typeof CATEGORY_COLORS)[number][] = ['blue', 'green', 'orange', 'violet', 'red', 'teal', 'pink', 'amber', 'indigo', 'slate'];

const findCategory = async (req: Request, id = req.params.categoryId) => {
  const category = await CategoryModel.findOne({ _id: id, company: getCompany(req)._id });
  if (!category) {
    throw new ApiError(404, 'Kategorija nije pronađena');
  }
  return category;
};

const assertNameFree = async (req: Request, name: string, excludeId?: Types.ObjectId) => {
  const exists = await CategoryModel.exists({
    company: getCompany(req)._id,
    name,
    ...(excludeId && { _id: { $ne: excludeId } }),
  }).collation(CATEGORY_COLLATION);
  if (exists) {
    throw new ApiError(409, `Kategorija "${name}" već postoji`);
  }
};

/** GET …/categories – sorted by name, each with its number of products. */
export const listCategories = async (req: Request, res: Response): Promise<void> => {
  const companyId = getCompany(req)._id;
  const [categories, counts] = await Promise.all([
    CategoryModel.find({ company: companyId }).collation(CATEGORY_COLLATION).sort({ name: 1 }).lean(),
    ProductModel.aggregate<{ _id: Types.ObjectId | null; count: number }>([
      { $match: { company: companyId } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]),
  ]);
  const countMap = new Map(counts.map((c) => [String(c._id), c.count]));

  res.json({
    success: true,
    message: 'OK',
    data: categories.map((category) => ({ ...category, productCount: countMap.get(String(category._id)) ?? 0 })),
  });
};

export const createCategory = async (req: Request, res: Response): Promise<void> => {
  const { name, color } = req.body as { name: string; color?: (typeof CATEGORY_COLORS)[number] };
  await assertNameFree(req, name);

  // No colour chosen → the first one not used yet, so categories are easy to tell apart.
  const used = new Set((await CategoryModel.find({ company: getCompany(req)._id }, { color: 1 }).lean()).map((c) => c.color));
  const nextColor = AUTO_COLOR_ORDER.find((c) => !used.has(c)) ?? 'slate';

  const category = await CategoryModel.create({ name, color: color ?? nextColor, company: getCompany(req)._id });
  res.status(201).json({ success: true, message: 'Kategorija je dodata', data: { ...category.toObject(), productCount: 0 } });
};

export const updateCategory = async (req: Request, res: Response): Promise<void> => {
  const category = await findCategory(req);
  const { name } = req.body as { name?: string };
  if (name !== undefined) {
    await assertNameFree(req, name, category._id);
  }
  category.set(req.body);
  await category.save();
  res.json({ success: true, message: 'Kategorija je sačuvana', data: category });
};

/** DELETE …/categories/:id?moveTo=<categoryId> – products move to `moveTo`, or become uncategorised. */
export const deleteCategory = async (req: Request, res: Response): Promise<void> => {
  const category = await findCategory(req);
  const moveTo = typeof req.query.moveTo === 'string' && req.query.moveTo ? req.query.moveTo : null;

  let target: Types.ObjectId | null = null;
  if (moveTo) {
    if (moveTo === category.id) {
      throw new ApiError(400, 'Proizvode nije moguće premjestiti u kategoriju koja se briše');
    }
    target = (await findCategory(req, moveTo))._id;
  }

  const { modifiedCount } = await ProductModel.updateMany(
    { company: getCompany(req)._id, category: category._id },
    { $set: { category: target } },
  );
  await category.deleteOne();

  res.json({ success: true, message: 'Kategorija je obrisana', data: { movedProducts: modifiedCount } });
};
