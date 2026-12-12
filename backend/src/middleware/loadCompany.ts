import type { NextFunction, Request, Response } from 'express';
import { isValidObjectId } from 'mongoose';
import { isAdminEmail } from '../config/env.js';
import { CompanyModel } from '../models/Company.js';
import { ApiError } from '../utils/ApiError.js';

const READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Loads `req.params.companyId` and checks access: the owner has full access,
 * an admin may open any company read-only (all changes are rejected).
 */
export const loadCompany = async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
  const { companyId } = req.params;

  if (typeof companyId !== 'string' || !isValidObjectId(companyId)) {
    throw new ApiError(404, 'Firma nije pronađena');
  }

  const company = await CompanyModel.findById(companyId);
  const isOwner = company?.owner.toString() === req.userId;
  const isAdmin = Boolean(req.userEmail && isAdminEmail(req.userEmail));
  if (!company || (!isOwner && !isAdmin)) {
    throw new ApiError(404, 'Firma nije pronađena');
  }

  if (!isOwner) {
    if (!READ_METHODS.has(req.method)) {
      throw new ApiError(403, 'Admin pregled – izmjene tuđih firmi nisu dozvoljene');
    }
    req.companyReadOnly = true;
  }

  req.company = company;
  next();
};

/** Returns `req.company`, guaranteed by `loadCompany`. */
export const getCompany = (req: Request) => {
  if (!req.company) {
    throw new ApiError(500, 'Company not loaded');
  }
  return req.company;
};
