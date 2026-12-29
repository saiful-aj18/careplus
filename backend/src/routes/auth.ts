import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { hashPassword, signToken, verifyPassword } from "../lib/auth";
import { badRequest, conflict, unauthorized } from "../lib/errors";

const router = Router();

const registerSchema = z.object({
  name: z.string().min(2, "Name is required"),
  email: z.string().email("Valid email required"),
  phone: z.string().min(11, "Valid phone number required"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

const loginSchema = z.object({
  email: z.string().email("Valid email required"),
  password: z.string().min(1, "Password is required"),
});

function publicUser(u: { id: string; name: string; email: string; role: string; branchId: string | null }) {
  return { id: u.id, name: u.name, email: u.email, role: u.role, branchId: u.branchId };
}

/** POST /api/auth/register — creates a PATIENT account only (role is fixed server-side). */
router.post("/register", async (req: Request, res: Response) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    throw badRequest("VALIDATION_ERROR", parsed.error.issues.map((i) => i.message).join("; "));
  }
  const { name, email, phone, password } = parsed.data;
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw conflict("EMAIL_TAKEN", "An account with this email already exists");
  const user = await prisma.user.create({
    data: { name, email, phone, password: await hashPassword(password), role: "PATIENT" },
  });
  const token = signToken({ userId: user.id, role: user.role });
  res.status(201).json({ data: { token, user: publicUser(user) } });
});

/** POST /api/auth/login */
router.post("/login", async (req: Request, res: Response) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    throw badRequest("VALIDATION_ERROR", parsed.error.issues.map((i) => i.message).join("; "));
  }
  const { email, password } = parsed.data;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await verifyPassword(password, user.password))) {
    throw unauthorized("Invalid email or password");
  }
  const token = signToken({ userId: user.id, role: user.role });
  res.json({ data: { token, user: publicUser(user) } });
});

export default router;
