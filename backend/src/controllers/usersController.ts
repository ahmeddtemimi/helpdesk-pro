import { Request, Response } from "express";
import prisma from "../lib/prisma";
import { badRequest, notFound } from "../lib/errors";
import { serializeUser } from "../lib/serializers";
import { ROLES, updateUserSchema } from "../lib/validation";
import { logActivity } from "../services/activity";

// GET /api/users?role=&search= — ADMIN|AGENT (agents need it for assign pickers).
export async function listUsers(req: Request, res: Response): Promise<void> {
  const { role, search } = req.query as { role?: string; search?: string };

  const where: any = {};
  if (role) {
    if (!ROLES.includes(role as any)) throw badRequest(`Invalid role: ${role}`);
    where.role = role;
  }
  if (search) {
    // No `mode: "insensitive"`: unsupported on SQLite. SQLite LIKE is
    // case-insensitive for ASCII; PostgreSQL contains is case-sensitive.
    where.OR = [{ name: { contains: search } }, { email: { contains: search } }];
  }

  const users = await prisma.user.findMany({ where, orderBy: { name: "asc" } });
  res.json({ items: users.map(serializeUser) });
}

// PATCH /api/users/:id { role?, isActive?, name? } — ADMIN only.
export async function updateUser(req: Request, res: Response): Promise<void> {
  const data = updateUserSchema.parse(req.body);
  const target = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!target) throw notFound("User not found");

  // Guard rail: an admin cannot demote or deactivate their own account,
  // which could lock every admin out of the system.
  if (target.id === req.user!.id && (data.isActive === false || (data.role && data.role !== "ADMIN"))) {
    throw badRequest("You cannot demote or deactivate your own account");
  }

  const user = await prisma.user.update({
    where: { id: target.id },
    data: data as any,
  });
  await logActivity(req.user!.id, "USER_UPDATED", "User", user.id, { ...data });
  res.json({ user: serializeUser(user) });
}
