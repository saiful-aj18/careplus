import { Router, type Request, type Response } from "express";
import { prisma } from "../lib/prisma";
import { badRequest, notFound } from "../lib/errors";
import { isValidDateStr, parseDate, todayDhaka } from "../lib/slots";

const router = Router();

/**
 * GET /api/queue/:doctorId?date=YYYY-MM-DD
 * Live queue board: which serial is being seen now, who is waiting,
 * and an estimated average wait (15 min per waiting patient).
 */
router.get("/:doctorId", async (req: Request, res: Response) => {
  const date = String(req.query.date ?? todayDhaka());
  if (!isValidDateStr(date)) {
    throw badRequest("VALIDATION_ERROR", "Query param date must be YYYY-MM-DD");
  }
  const doctor = await prisma.doctor.findUnique({
    where: { id: String(req.params.doctorId) },
    include: { user: { select: { name: true } }, branch: { select: { id: true, name: true } } },
  });
  if (!doctor) throw notFound("Doctor not found");

  const todays = await prisma.appointment.findMany({
    where: {
      doctorId: doctor.id,
      date: parseDate(date),
      status: { in: ["BOOKED", "IN_PROGRESS"] },
    },
    include: { patient: { select: { name: true } } },
    orderBy: { serialNo: "asc" },
  });

  const inProgress = todays.find((a) => a.status === "IN_PROGRESS");
  const waiting = todays.filter((a) => a.status === "BOOKED");

  res.json({
    data: {
      doctor: {
        id: doctor.id,
        name: doctor.user.name,
        specialization: doctor.specialization,
        branch: doctor.branch,
      },
      date,
      currentSerial: inProgress ? inProgress.serialNo : null,
      waiting: waiting.map((a) => ({
        serialNo: a.serialNo,
        patientName: a.patient.name,
        slotTime: a.slotTime,
        status: a.status,
      })),
      averageWaitMinutes: waiting.length * 15,
    },
  });
});

export default router;
