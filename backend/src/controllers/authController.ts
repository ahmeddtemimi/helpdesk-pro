import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import prisma from "../lib/prisma";
import { conflict, unauthorized } from "../lib/errors";
import { serializeUser } from "../lib/serializers";
import {
  changePasswordSchema,
  loginSchema,
  profileSchema,
  registerSchema,
} from "../lib/validation";
import { clearAuthCookie, setAuthCookie, signToken } from "../middleware/auth";
import { logActivity } from "../services/activity";

const BCRYPT_ROUNDS = 10;

// POST /api/auth/register — always creates an EMPLOYEE account.
export async function register(req: Request, res: Response): Promise<void> {
  const { name, email, password } = registerSchema.parse(req.body);
  const normalizedEmail = email.toLowerCase();

  const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (existing) throw conflict("An account with this email already exists");

  const user = await prisma.user.create({
    data: {
      name,
      email: normalizedEmail,
      passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS),
      role: "EMPLOYEE" as any,
    },
  });

  await logActivity(user.id, "USER_REGISTERED", "User", user.id, { email: user.email });

  const token = signToken(user.id);
  setAuthCookie(res, token);
  res.status(201).json({ user: serializeUser(user), token });
}

// POST /api/auth/login — generic 401 so we never reveal which part was wrong.
export async function login(req: Request, res: Response): Promise<void> {
  const { email, password } = loginSchema.parse(req.body);

  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  const passwordOk = user ? await bcrypt.compare(password, user.passwordHash) : false;
  if (!user || !passwordOk || !user.isActive) {
    throw unauthorized("Invalid email or password");
  }

  const token = signToken(user.id);
  setAuthCookie(res, token);
  res.json({ user: serializeUser(user), token });
}

// POST /api/auth/logout
export async function logout(_req: Request, res: Response): Promise<void> {
  clearAuthCookie(res);
  res.json({ ok: true });
}

// GET /api/auth/me
export async function me(req: Request, res: Response): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
  if (!user) throw unauthorized();
  res.json({ user: serializeUser(user) });
}

// PATCH /api/auth/profile { name }
export async function updateProfile(req: Request, res: Response): Promise<void> {
  const { name } = profileSchema.parse(req.body);
  const user = await prisma.user.update({ where: { id: req.user!.id }, data: { name } });
  await logActivity(user.id, "PROFILE_UPDATED", "User", user.id, { name });
  res.json({ user: serializeUser(user) });
}

// POST /api/auth/change-password { currentPassword, newPassword }
export async function changePassword(req: Request, res: Response): Promise<void> {
  const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);
  const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
  if (!user) throw unauthorized();

  const ok = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!ok) throw unauthorized("Current password is incorrect");

  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await bcrypt.hash(newPassword, BCRYPT_ROUNDS) },
  });
  await logActivity(user.id, "PASSWORD_CHANGED", "User", user.id);
  res.json({ ok: true });
}
