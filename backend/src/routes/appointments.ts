import { Router, type Response } from "express";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { badRequest, conflict, forbidden, notFound } from "../lib/errors";
import { isValidDateStr, parseDate, toMinutes, todayDhaka } from "../lib/slots";
import { authenticate, requireRole, type AuthedRequest } from "../middleware/auth";

const router = Router();

const bookSchema = z.object({
  doctorId: z.string().uuid("doctorId must be a valid id"),
  date: z.string().refine(isValidDateStr, "date must be YYYY-MM-DD"),
  slotTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "slotTime must be HH:MM"),
});

const statusSchema = z.object({
  status: z.enum(["BOOKED", "IN_PROGRESS", "COMPLETED", "CANCELLED", "NO_SHOW"]),
});

function serialize(a: {
  id: string; patientId: string; doctorId: string; date: Date; slotTime: string;
  serialNo: number; status: string; paymentStatus: string; paidAmount: number;
  patient?: { id: string; name: string; phone: string } | null;
  doctor?: { id: string; specialization: string; consultationFee: number; user?: { name: string } | null; branch?: { id: string; name: string } | null } | null;
}) {
  return {
    id: a.id,
    patientId: a.patientId,
    doctorId: a.doctorId,
    date: a.date.toISOString().slice(0, 10),
    slotTime: a.slotTime,
    serialNo: a.serialNo,
    status: a.status,
    paymentStatus: a.paymentStatus,
    paidAmount: a.paidAmount,
    ...(a.patient ? { patient: a.patient } : {}),
    ...(a.doctor
      ? {
          doctor: {
            id: a.doctor.id,
            name: a.doctor.user?.name,
            specialization: a.doctor.specialization,
            consultationFee: a.doctor.consultationFee,
            branch: a.doctor.branch ?? undefined,
          },
        }
      : {}),
  };
}

const includeAll = {
  patient: { select: { id: true, name: true, phone: true } },
  doctor: {
    select: {
      id: true, specialization: true, consultationFee: true,
      user: { select: { name: true } },
      branch: { select: { id: true, name: true } },
    },
  },
} as const;

/**
 * POST /api/appointments (patient)
 * Transactional booking: the @@unique([doctorId, date, slotTime]) constraint
 * is the source of truth — a pre-check alone is never trusted.
 */
router.post("/", authenticate, requireRole("PATIENT"), async (req: AuthedRequest, res: Response) => {
  const parsed = bookSchema.safeParse(req.body);
  if (!parsed.success) {
    throw badRequest("VALIDATION_ERROR", parsed.error.issues.map((i) => i.message).join("; "));
  }
  const { doctorId, date, slotTime } = parsed.data;
  const patientId = req.user!.userId;

  const doctor = await prisma.doctor.findUnique({
    where: { id: doctorId },
    include: { schedules: true },
  });
  if (!doctor) throw notFound("Doctor not found");

  // Slot must exist in the doctor's schedule for that weekday (Friday = closed).
  const weekday = parseDate(date).getUTCDay();
  const inSchedule = doctor.schedules.some(
    (s) =>
      s.weekday === weekday &&
      toMinutes(s.startTime) <= toMinutes(slotTime) &&
      toMinutes(slotTime) + s.slotMinutes <= toMinutes(s.endTime) &&
      (toMinutes(slotTime) - toMinutes(s.startTime)) % s.slotMinutes === 0,
  );
  if (!inSchedule) {
    throw badRequest("SLOT_INVALID", "This doctor does not see patients at that time");
  }

  try {
    const created = await prisma.$transaction(async (tx) => {
      const serialNo =
        (await tx.appointment.count({
          where: { doctorId, date: parseDate(date), status: { notIn: ["CANCELLED", "NO_SHOW"] } },
        })) + 1;
      return tx.appointment.create({
        data: {
          patientId,
          doctorId,
          date: parseDate(date),
          slotTime,
          serialNo,
          status: "BOOKED",
        },
        include: includeAll,
      });
    });
    res.status(201).json({ data: serialize(created) });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw conflict("SLOT_TAKEN", "This slot is already booked. Please choose another time.");
    }
    throw err;
  }
});

/** GET /api/appointments/my */
router.get("/my", authenticate, async (req: AuthedRequest, res: Response) => {
  const role = req.user!.role;
  const userId = req.user!.userId;
  let where: Record<string, unknown> = {};
  if (role === "PATIENT") {
    where = { patientId: userId };
  } else if (role === "DOCTOR") {
    const doc = await prisma.doctor.findUnique({ where: { userId } });
    if (!doc) throw notFound("Doctor profile not found");
    where = { doctorId: doc.id };
  } else if (role === "RECEPTIONIST" || role === "ADMIN") {
    where = {};
  } else {
    throw forbidden("Lab technicians cannot view appointments");
  }
  const list = await prisma.appointment.findMany({
    where,
    include: includeAll,
    orderBy: [{ date: "desc" }, { slotTime: "asc" }],
  });
  res.json({ data: list.map(serialize) });
});

/** GET /api/appointments/:id */
router.get("/:id", authenticate, async (req: AuthedRequest, res: Response) => {
  const appt = await prisma.appointment.findUnique({ where: { id: String(req.params.id) }, include: includeAll });
  if (!appt) throw notFound("Appointment not found");
  const role = req.user!.role;
  const userId = req.user!.userId;
  if (role === "PATIENT" && appt.patientId !== userId) throw forbidden("This appointment belongs to another patient");
  if (role === "DOCTOR") {
    const doc = await prisma.doctor.findUnique({ where: { userId } });
    if (!doc || appt.doctorId !== doc.id) throw forbidden("This appointment is not with you");
  }
  if (role === "LAB_TECH") throw forbidden("Lab technicians cannot view appointments");
  res.json({ data: serialize(appt) });
});

/**
 * PATCH /api/appointments/:id/status (receptionist / doctor / admin)
 * Writes an AuditLog row.
 */
router.patch(
  "/:id/status",
  authenticate,
  requireRole("RECEPTIONIST", "DOCTOR", "ADMIN"),
  async (req: AuthedRequest, res: Response) => {
    const parsed = statusSchema.safeParse(req.body);
    if (!parsed.success) {
      throw badRequest("VALIDATION_ERROR", parsed.error.issues.map((i) => i.message).join("; "));
    }
    const appt = await prisma.appointment.findUnique({ where: { id: String(req.params.id) } });
    if (!appt) throw notFound("Appointment not found");
    if (req.user!.role === "DOCTOR") {
      const doc = await prisma.doctor.findUnique({ where: { userId: req.user!.userId } });
      if (!doc || appt.doctorId !== doc.id) throw forbidden("This appointment is not with you");
    }
    const updated = await prisma.$transaction(async (tx) => {
      const a = await tx.appointment.update({
        where: { id: appt.id },
        data: { status: parsed.data.status },
        include: includeAll,
      });
      await tx.auditLog.create({
        data: {
          actorId: req.user!.userId,
          action: "APPOINTMENT_STATUS_CHANGED",
          entity: "Appointment",
          entityId: appt.id,
          oldValue: appt.status,
          newValue: parsed.data.status,
        },
      });
      return a;
    });
    res.json({ data: serialize(updated) });
  },
);

export { todayDhaka };
export default router;
