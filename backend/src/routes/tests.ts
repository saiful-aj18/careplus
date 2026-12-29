import { Router, type Response } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { badRequest, forbidden, notFound } from "../lib/errors";
import { authenticate, requireRole, type AuthedRequest } from "../middleware/auth";

const router = Router();

const createSchema = z.object({
  patientId: z.string().uuid("patientId must be a valid id"),
  testName: z.string().min(2, "testName is required"),
  price: z.number().int().positive("price must be a positive number (BDT)"),
});

const statusSchema = z.object({
  status: z.enum(["ORDERED", "SAMPLE_COLLECTED", "PROCESSING", "READY", "DELIVERED"]),
  resultSummary: z.string().optional(),
});

function serialize(t: {
  id: string; patientId: string; testName: string; price: number; status: string;
  resultSummary: string | null; paymentStatus: string; paidAmount: number; createdAt: Date;
  patient?: { id: string; name: string; phone: string } | null;
}) {
  return {
    id: t.id,
    patientId: t.patientId,
    testName: t.testName,
    price: t.price,
    status: t.status,
    resultSummary: t.resultSummary,
    paymentStatus: t.paymentStatus,
    paidAmount: t.paidAmount,
    createdAt: t.createdAt.toISOString(),
    ...(t.patient ? { patient: t.patient } : {}),
  };
}

const includePatient = { patient: { select: { id: true, name: true, phone: true } } } as const;

/** POST /api/tests (receptionist / admin) */
router.post("/", authenticate, requireRole("RECEPTIONIST", "ADMIN"), async (req: AuthedRequest, res: Response) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    throw badRequest("VALIDATION_ERROR", parsed.error.issues.map((i) => i.message).join("; "));
  }
  const patient = await prisma.user.findUnique({ where: { id: parsed.data.patientId } });
  if (!patient || patient.role !== "PATIENT") throw notFound("Patient not found");
  const created = await prisma.testOrder.create({
    data: { ...parsed.data, status: "ORDERED", paymentStatus: "UNPAID", paidAmount: 0 },
    include: includePatient,
  });
  res.status(201).json({ data: serialize(created) });
});

/** GET /api/tests/my (patient) */
router.get("/my", authenticate, requireRole("PATIENT"), async (req: AuthedRequest, res: Response) => {
  const list = await prisma.testOrder.findMany({
    where: { patientId: req.user!.userId },
    orderBy: { createdAt: "desc" },
  });
  res.json({ data: list.map(serialize) });
});

/** GET /api/tests?status= (lab / admin / receptionist) */
router.get("/", authenticate, requireRole("LAB_TECH", "ADMIN", "RECEPTIONIST"), async (req: AuthedRequest, res: Response) => {
  const status = typeof req.query.status === "string" ? req.query.status : undefined;
  const valid = ["ORDERED", "SAMPLE_COLLECTED", "PROCESSING", "READY", "DELIVERED"];
  if (status && !valid.includes(status)) {
    throw badRequest("VALIDATION_ERROR", `status must be one of ${valid.join(", ")}`);
  }
  const list = await prisma.testOrder.findMany({
    where: status ? { status: status as never } : {},
    include: includePatient,
    orderBy: { createdAt: "desc" },
  });
  res.json({ data: list.map(serialize) });
});

/** GET /api/tests/:id — patient (own only) or staff */
router.get("/:id", authenticate, async (req: AuthedRequest, res: Response) => {
  const t = await prisma.testOrder.findUnique({ where: { id: String(req.params.id) }, include: includePatient });
  if (!t) throw notFound("Test order not found");
  if (req.user!.role === "PATIENT" && t.patientId !== req.user!.userId) {
    throw forbidden("This test order belongs to another patient");
  }
  if (req.user!.role === "DOCTOR") throw forbidden("Doctors cannot view test orders");
  res.json({ data: serialize(t) });
});

/**
 * PATCH /api/tests/:id/status (lab tech only)
 * Writes an AuditLog row.
 */
router.patch("/:id/status", authenticate, requireRole("LAB_TECH"), async (req: AuthedRequest, res: Response) => {
  const parsed = statusSchema.safeParse(req.body);
  if (!parsed.success) {
    throw badRequest("VALIDATION_ERROR", parsed.error.issues.map((i) => i.message).join("; "));
  }
  const t = await prisma.testOrder.findUnique({ where: { id: String(req.params.id) } });
  if (!t) throw notFound("Test order not found");
  const updated = await prisma.$transaction(async (tx) => {
    const u = await tx.testOrder.update({
      where: { id: t.id },
      data: {
        status: parsed.data.status,
        ...(parsed.data.resultSummary !== undefined ? { resultSummary: parsed.data.resultSummary } : {}),
      },
      include: includePatient,
    });
    await tx.auditLog.create({
      data: {
        actorId: req.user!.userId,
        action: "TEST_STATUS_CHANGED",
        entity: "TestOrder",
        entityId: t.id,
        oldValue: t.status,
        newValue: parsed.data.status,
      },
    });
    return u;
  });
  res.json({ data: serialize(updated) });
});

export default router;
