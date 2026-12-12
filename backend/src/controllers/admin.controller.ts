import bcrypt from 'bcryptjs';
import type { Request, Response } from 'express';
import { isAdminEmail } from '../config/env.js';
import { Types } from 'mongoose';
import { CategoryModel } from '../models/Category.js';
import { ClientModel } from '../models/Client.js';
import { CompanyModel } from '../models/Company.js';
import { InvoiceModel } from '../models/Invoice.js';
import { ProductModel } from '../models/Product.js';
import { UserModel } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';

/** GET /api/admin/users – all accounts with their number of companies. */
export const listUsers = async (_req: Request, res: Response): Promise<void> => {
  const [users, counts, invoiceCounts] = await Promise.all([
    UserModel.find({}, { name: 1, email: 1, createdAt: 1, passwordChangedAt: 1 }).sort({ createdAt: -1 }).lean(),
    CompanyModel.aggregate<{ _id: unknown; count: number }>([{ $group: { _id: '$owner', count: { $sum: 1 } } }]),
    // Invoices per owner: invoice → company → owner.
    InvoiceModel.aggregate<{ _id: unknown; count: number }>([
      { $group: { _id: '$company', count: { $sum: 1 } } },
      { $lookup: { from: 'companies', localField: '_id', foreignField: '_id', as: 'company' } },
      { $unwind: '$company' },
      { $group: { _id: '$company.owner', count: { $sum: '$count' } } },
    ]),
  ]);
  const companyCount = new Map(counts.map((c) => [String(c._id), c.count]));
  const invoiceCount = new Map(invoiceCounts.map((c) => [String(c._id), c.count]));

  res.json({
    success: true,
    message: 'OK',
    data: users.map((user) => ({
      id: String(user._id),
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
      passwordChangedAt: user.passwordChangedAt,
      companies: companyCount.get(String(user._id)) ?? 0,
      invoices: invoiceCount.get(String(user._id)) ?? 0,
      isAdmin: isAdminEmail(user.email),
    })),
  });
};

/** PATCH /api/admin/users/:userId/password – sets a new password and logs the user out everywhere. */
export const setUserPassword = async (req: Request, res: Response): Promise<void> => {
  const { password } = req.body as { password: string };
  const user = await UserModel.findById(req.params.userId);
  if (!user) {
    throw new ApiError(404, 'Korisnik nije pronađen');
  }

  user.password = await bcrypt.hash(password, 12);
  // Your own session stays valid; everyone else is logged out of existing sessions.
  user.passwordChangedAt = user.id === req.userId ? null : new Date();
  await user.save();

  res.json({ success: true, message: `Lozinka za ${user.email} je promijenjena` });
};

const countBy = async (model: { aggregate: typeof InvoiceModel.aggregate }, companyIds: Types.ObjectId[]) => {
  const rows = await model.aggregate<{ _id: Types.ObjectId; count: number }>([
    { $match: { company: { $in: companyIds } } },
    { $group: { _id: '$company', count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), r.count]));
};

/** GET /api/admin/users/:userId – the user with all their companies and what each contains. */
export const getUser = async (req: Request, res: Response): Promise<void> => {
  const user = await UserModel.findById(req.params.userId, { name: 1, email: 1, createdAt: 1, passwordChangedAt: 1 }).lean();
  if (!user) {
    throw new ApiError(404, 'Korisnik nije pronađen');
  }

  const companies = await CompanyModel.find({ owner: user._id }, { name: 1, city: 1, taxId: 1, currency: 1, logo: 1, createdAt: 1 })
    .sort({ name: 1 })
    .lean();
  const ids = companies.map((c) => c._id);

  const [invoices, products, clients, categories, invoiceStats] = await Promise.all([
    countBy(InvoiceModel, ids),
    countBy(ProductModel, ids),
    countBy(ClientModel, ids),
    countBy(CategoryModel, ids),
    InvoiceModel.aggregate<{ _id: Types.ObjectId; total: number; unpaid: number; lastIssueDate: Date }>([
      { $match: { company: { $in: ids }, status: { $ne: 'cancelled' } } },
      {
        $group: {
          _id: '$company',
          total: { $sum: '$total' },
          unpaid: { $sum: { $cond: [{ $eq: ['$status', 'unpaid'] }, '$total', 0] } },
          lastIssueDate: { $max: '$issueDate' },
        },
      },
    ]),
  ]);
  const stats = new Map(invoiceStats.map((s) => [String(s._id), s]));

  res.json({
    success: true,
    message: 'OK',
    data: {
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
        passwordChangedAt: user.passwordChangedAt,
        isAdmin: isAdminEmail(user.email),
      },
      companies: companies.map((c) => {
        const id = String(c._id);
        return {
          _id: id,
          name: c.name,
          city: c.city,
          taxId: c.taxId,
          currency: c.currency,
          logo: c.logo,
          createdAt: c.createdAt,
          counts: {
            invoices: invoices.get(id) ?? 0,
            products: products.get(id) ?? 0,
            clients: clients.get(id) ?? 0,
            categories: categories.get(id) ?? 0,
          },
          /** Sum of non-cancelled invoices, in the company currency. */
          invoicedTotal: stats.get(id)?.total ?? 0,
          unpaidTotal: stats.get(id)?.unpaid ?? 0,
          lastInvoiceDate: stats.get(id)?.lastIssueDate ?? null,
        };
      }),
    },
  });
};
