import type { CompanyDocument } from '../models/Company.js';

declare global {
  namespace Express {
    interface Request {
      /** Set by `requireAuth`. */
      userId?: string;
      /** Set by `requireAuth`. */
      userEmail?: string;
      /** Set by `loadCompany` – the company owned by the current user. */
      company?: CompanyDocument;
      /** Set by `loadCompany` when an admin views someone else's company (read-only). */
      companyReadOnly?: boolean;
    }
  }
}

export {};
