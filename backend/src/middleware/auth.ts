import type { NextFunction, Request, Response } from 'express';
import { isAdminEmail } from '../config/env.js';
import { UserModel } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { verifyToken } from '../utils/jwt.js';

export const AUTH_COOKIE = 'token';

export const requireAuth = async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
  const cookieToken = req.cookies?.[AUTH_COOKIE] as string | undefined;
  const header = req.headers.authorization;
  const bearer = header?.startsWith('Bearer ') ? header.slice(7) : undefined;

  const payload = verifyToken(cookieToken ?? bearer ?? '');
  if (!payload) {
    throw new ApiError(401, 'Niste prijavljeni');
  }

  // The user must still exist, and the session must be newer than the last password reset.
  const user = await UserModel.findById(payload.sub, { email: 1, passwordChangedAt: 1 }).lean();
  if (!user) {
    throw new ApiError(401, 'Niste prijavljeni');
  }
  if (user.passwordChangedAt && (payload.iat ?? 0) * 1000 < user.passwordChangedAt.getTime() - 1000) {
    throw new ApiError(401, 'Lozinka je promijenjena, prijavite se ponovo');
  }

  req.userId = payload.sub;
  req.userEmail = user.email;
  next();
};

/** Use after `requireAuth`. Admins are listed in the ADMIN_EMAILS environment variable. */
export const requireAdmin = (req: Request, _res: Response, next: NextFunction): void => {
  if (!req.userEmail || !isAdminEmail(req.userEmail)) {
    throw new ApiError(403, 'Nemate pristup');
  }
  next();
};
