import bcrypt from 'bcryptjs';
import type { Request, Response } from 'express';
import { isAdminEmail } from '../config/env.js';
import { CompanyModel } from '../models/Company.js';
import { UserModel } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';

/** GET /api/admin/users – all accounts with their number of companies. */
export const listUsers = async (_req: Request, res: Response): Promise<void> => {
  const [users, counts] = await Promise.all([
    UserModel.find({}, { name: 1, email: 1, createdAt: 1, passwordChangedAt: 1 }).sort({ createdAt: -1 }).lean(),
    CompanyModel.aggregate<{ _id: unknown; count: number }>([{ $group: { _id: '$owner', count: { $sum: 1 } } }]),
  ]);
  const companyCount = new Map(counts.map((c) => [String(c._id), c.count]));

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
