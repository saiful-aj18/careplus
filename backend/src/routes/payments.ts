import { Router, type Response } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { badRequest, notFound } from "../lib/errors";
import { outstanding, paymentStatusFor } from "../lib/slots";
import { authenticate, requireRole, type AuthedRequest } from "../middleware/auth";

const router = Router();

const paymentSchema = z
  .object({
    appointmentId: z.string().uuid().optional(),
    testOrderId: z.string().uuid().optional(),
    amount: z.number().int().positive("amount must be a positive number (BDT)"),
    method: z.enum(["CASH", "BKASH", "NAGAD", "CARD"]),
  })
  .refine((d) => (d.appointmentId ? !d.testOrderId : !!d.testOrderId), {
    message: "Provide exactly one of appointmentId or testOrderId",
  });

/**
 * POST /api/payments (receptionist / admin)
 * Records a (possibly partial) manual payment. Updates paidAmount and
 * paymentStatus (UNPAID -> PARTIAL -> PAID) and returns the outstanding balance.
 */
router.post("/", authenticate, requireRole("RECEPTIONIST", "ADMIN"), async (req: AuthedRequest, res: Response) => {
  const parsed = paymentSchema.safeParse(req.body);
  if (!parsed.success) {
    throw badRequest("VALIDATION_ERROR", parsed.error.issues.map((i) => i.message).join("; "));
  }
  const { appointmentId, testOrderId, amount } = parsed.data;

  if (appointmentId) {
    const appt = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: { doctor: { select: { consultationFee: true } } },
    });
    if (!appt) throw notFound("Appointment not found");
    const total = appt.doctor.consultationFee;
    if (amount > outstanding(total, appt.paidAmount)) {
      throw badRequest("OVERPAYMENT", `Amount exceeds the outstanding balance of ${outstanding(total, appt.paidAmount)} BDT`);
    }
    const newPaid = appt.paidAmount + amount;
    const updated = await prisma.appointment.update({
      where: { id: appt.id },
      data: { paidAmount: newPaid, paymentStatus: paymentStatusFor(total, newPaid) },
    });
    return res.json({
      data: {
        kind: "APPOINTMENT",
        id: updated.id,
        total,
        paidAmount: updated.paidAmount,
        paymentStatus: updated.paymentStatus,
        outstanding: outstanding(total, newPaid),
      },
    });
  }

  const test = await prisma.testOrder.findUnique({ where: { id: testOrderId! } });
  if (!test) throw notFound("Test order not found");
  if (amount > outstanding(test.price, test.paidAmount)) {
    throw badRequest("OVERPAYMENT", `Amount exceeds the outstanding balance of ${outstanding(test.price, test.paidAmount)} BDT`);
  }
  const newPaid = test.paidAmount + amount;
  const updated = await prisma.testOrder.update({
    where: { id: test.id },
    data: { paidAmount: newPaid, paymentStatus: paymentStatusFor(test.price, newPaid) },
  });
  return res.json({
    data: {
      kind: "TEST",
      id: updated.id,
      total: test.price,
      paidAmount: updated.paidAmount,
      paymentStatus: updated.paymentStatus,
      outstanding: outstanding(test.price, newPaid),
    },
  });
});

export default router;
