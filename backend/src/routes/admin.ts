import { Router, type Response } from "express";
import { prisma } from "../lib/prisma";
import { parseDate, todayDhaka } from "../lib/slots";
import { authenticate, requireRole, type AuthedRequest } from "../middleware/auth";

const router = Router();
const auditRouter = Router();

/** GET /api/admin/overview (admin) */
router.get(
  "/overview",
  authenticate,
  requireRole("ADMIN"),
  async (_req: AuthedRequest, res: Response) => {
    const today = todayDhaka();
    const todayDate = parseDate(today);

    const [todayAppointments, appointments, tests] = await Promise.all([
      prisma.appointment.count({ where: { date: todayDate } }),
      prisma.appointment.findMany({
        where: { date: todayDate },
        select: { paidAmount: true },
      }),
      prisma.testOrder.findMany({
        where: { createdAt: { gte: new Date(`${today}T00:00:00.000Z`), lt: new Date(`${today}T23:59:59.999Z`) } },
        select: { paidAmount: true },
      }),
    ]);

    const todayRevenue =
      appointments.reduce((s, a) => s + a.paidAmount, 0) +
      tests.reduce((s, t) => s + t.paidAmount, 0);

    // Outstanding across all open appointments (fee - paid) + open test orders (price - paid).
    const [openAppts, openTests] = await Promise.all([
      prisma.appointment.findMany({
        where: { paymentStatus: { not: "PAID" }, status: { notIn: ["CANCELLED", "NO_SHOW"] } },
        select: { paidAmount: true, doctor: { select: { consultationFee: true } } },
      }),
      prisma.testOrder.findMany({
        where: { paymentStatus: { not: "PAID" } },
        select: { price: true, paidAmount: true },
      }),
    ]);
    const outstandingTotal =
      openAppts.reduce((s, a) => s + Math.max(0, a.doctor.consultationFee - a.paidAmount), 0) +
      openTests.reduce((s, t) => s + Math.max(0, t.price - t.paidAmount), 0);

    const [testsByStatusRaw, appointmentsByStatusRaw, monthPatientGroups] = await Promise.all([
      prisma.testOrder.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.appointment.groupBy({ by: ["status"], _count: { _all: true } }),
      // Distinct patients with an appointment in the current month.
      prisma.appointment.groupBy({
        by: ["patientId"],
        where: {
          date: {
            gte: new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1, 1)),
            lt: new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 1)),
          },
        },
      }),
    ]);
    const testsByStatus: Record<string, number> = {};
    for (const r of testsByStatusRaw) testsByStatus[r.status] = r._count._all;
    const appointmentsByStatus: Record<string, number> = {};
    for (const r of appointmentsByStatusRaw) appointmentsByStatus[r.status] = r._count._all;

    res.json({
      data: {
        todayAppointments,
        todayRevenue,
        outstandingTotal,
        totalPatients: monthPatientGroups.length,
        testsByStatus,
        appointmentsByStatus,
      },
    });
  },
);

/** GET /api/audit-logs (admin) */
auditRouter.get(
  "/",
  authenticate,
  requireRole("ADMIN"),
  async (_req: AuthedRequest, res: Response) => {
    const logs = await prisma.auditLog.findMany({
      include: { actor: { select: { id: true, name: true, role: true } } },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    res.json({
      data: logs.map((l) => ({
        id: l.id,
        action: l.action,
        entity: l.entity,
        entityId: l.entityId,
        oldValue: l.oldValue,
        newValue: l.newValue,
        createdAt: l.createdAt.toISOString(),
        actor: l.actor,
      })),
    });
  },
);

export { auditRouter };
export default router;
