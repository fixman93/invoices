import bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import type { CookieOptions, Request, Response } from 'express';
import { env, isAdminEmail, isProduction } from '../config/env.js';
import { AUTH_COOKIE } from '../middleware/auth.js';
import { UserModel, type UserDocument } from '../models/User.js';
import { sendMail } from '../services/mail.service.js';
import { ApiError } from '../utils/ApiError.js';
import { signToken } from '../utils/jwt.js';

const COOKIE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

// In production the frontend (Vercel) and API (Heroku) are on different sites, so the cookie must be SameSite=None.
const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: isProduction ? 'none' : 'lax',
  path: '/',
};

const toPublicUser = (user: UserDocument) => ({
  id: user.id as string,
  name: user.name,
  email: user.email,
  isAdmin: isAdminEmail(user.email),
});

const sendAuth = (res: Response, user: UserDocument, status = 200) => {
  res.cookie(AUTH_COOKIE, signToken(user.id as string), { ...cookieOptions, maxAge: COOKIE_MAX_AGE });
  res.status(status).json({ success: true, message: 'OK', data: toPublicUser(user) });
};

export const register = async (req: Request, res: Response): Promise<void> => {
  const { name, email, password } = req.body as { name: string; email: string; password: string };

  if (await UserModel.exists({ email })) {
    throw new ApiError(409, 'Nalog sa ovim emailom već postoji');
  }

  const user = await UserModel.create({ name, email, password: await bcrypt.hash(password, 12) });
  sendAuth(res, user, 201);
};

export const login = async (req: Request, res: Response): Promise<void> => {
  const { email, password } = req.body as { email: string; password: string };

  const user = await UserModel.findOne({ email }).select('+password');
  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw new ApiError(401, 'Pogrešan email ili lozinka');
  }

  sendAuth(res, user);
};

export const logout = (_req: Request, res: Response): void => {
  res.clearCookie(AUTH_COOKIE, cookieOptions);
  res.json({ success: true, message: 'Odjavljeni ste' });
};

export const me = async (req: Request, res: Response): Promise<void> => {
  const user = await UserModel.findById(req.userId);
  if (!user) {
    throw new ApiError(401, 'Niste prijavljeni');
  }
  res.json({ success: true, message: 'OK', data: toPublicUser(user) });
};

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);

/**
 * Frontend address for e-mail links. In production always the configured URL – a request header could be forged
 * to point the link (with a valid token) at someone else's site. Locally the Vite port varies (5173, 5174…),
 * so a localhost Origin is used as-is.
 */
const appUrlFor = (req: Request) => {
  const origin = req.get('origin') ?? '';
  if (!isProduction && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return origin;
  return env.appUrl;
};

/** POST /api/auth/forgot-password – e-mails a one-hour reset link. Same answer whether or not the account exists. */
export const forgotPassword = async (req: Request, res: Response): Promise<void> => {
  const { email } = req.body as { email: string };
  const genericResponse = {
    success: true,
    message: 'Ako nalog sa ovim emailom postoji, poslali smo link za promjenu lozinke.',
  };

  const user = await UserModel.findOne({ email });
  if (!user) {
    res.json(genericResponse);
    return;
  }

  const token = randomBytes(32).toString('hex');
  user.set({ resetPasswordTokenHash: hashToken(token), resetPasswordExpires: new Date(Date.now() + RESET_TOKEN_TTL_MS) });
  await user.save();

  const link = `${appUrlFor(req)}/reset-password?token=${token}`;
  const name = escapeHtml(user.name);
  try {
    await sendMail({
      to: user.email,
      subject: 'Promjena lozinke',
      text: `Zdravo ${user.name},\n\nZatražena je promjena lozinke za vaš nalog. Novu lozinku postavite ovdje (link važi 1 sat):\n${link}\n\nAko niste vi tražili promjenu, ignorišite ovaj email – lozinka ostaje ista.`,
      html: `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;color:#1f2937;max-width:480px">
  <p>Zdravo ${name},</p>
  <p>Zatražena je promjena lozinke za vaš nalog. Kliknite na dugme da postavite novu lozinku. Link važi 1 sat.</p>
  <p style="margin:28px 0"><a href="${link}" style="background:#111827;color:#ffffff;padding:12px 22px;border-radius:8px;text-decoration:none;display:inline-block">Postavi novu lozinku</a></p>
  <p style="font-size:13px;color:#6b7280">Ako dugme ne radi, kopirajte ovaj link u pregledač:<br><a href="${link}" style="color:#6b7280;word-break:break-all">${link}</a></p>
  <p style="font-size:13px;color:#6b7280">Ako niste vi tražili promjenu, ignorišite ovaj email – lozinka ostaje ista.</p>
</div>`,
    });
  } catch (error) {
    console.error('Forgot password e-mail failed:', error);
    throw new ApiError(502, 'Slanje emaila nije uspjelo, pokušajte ponovo kasnije');
  }

  res.json(genericResponse);
};

/** POST /api/auth/reset-password – sets the new password, logs out other sessions and logs this one in. */
export const resetPassword = async (req: Request, res: Response): Promise<void> => {
  const { token, password } = req.body as { token: string; password: string };

  const user = await UserModel.findOne({
    resetPasswordTokenHash: hashToken(token),
    resetPasswordExpires: { $gt: new Date() },
  });
  if (!user) {
    throw new ApiError(400, 'Link za promjenu lozinke je neispravan ili je istekao. Zatražite novi.');
  }

  user.set({
    password: await bcrypt.hash(password, 12),
    passwordChangedAt: new Date(),
    resetPasswordTokenHash: null,
    resetPasswordExpires: null,
  });
  await user.save();

  sendAuth(res, user);
};
