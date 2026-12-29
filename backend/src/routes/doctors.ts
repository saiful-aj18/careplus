import { Router, type Request, type Response } from "express";
import { prisma } from "../lib/prisma";
import { generateSlots, isValidDateStr, parseDate } from "../lib/slots";
import { badRequest, notFound } from "../lib/errors";

const router = Router();

/** GET /api/doctors?specialization=&branchId= */
router.get("/", async (req: Request, res: Response) => {
  const { specialization, branchId } = req.query;
  const doctors = await prisma.doctor.findMany({
    where: {
      ...(typeof specialization === "string" && specialization
        ? { specialization: { contains: specialization, mode: "insensitive" } }
        : {}),
      ...(typeof branchId === "string" && branchId ? { branchId } : {}),
    },
    include: {
      user: { select: { name: true } },
      branch: { select: { id: true, name: true } },
      schedules: {
        select: { weekday: true, startTime: true, endTime: true, slotMinutes: true },
        orderBy: [{ weekday: "asc" }, { startTime: "asc" }],
      },
    },
    orderBy: { specialization: "asc" },
  });
  res.json({
    data: doctors.map((d) => ({
      id: d.id,
      name: d.user.name,
      specialization: d.specialization,
      consultationFee: d.consultationFee,
      branch: d.branch,
      schedules: d.schedules,
    })),
  });
});

/** GET /api/doctors/:id/slots?date=YYYY-MM-DD — free slots (booked excluded). Friday = closed. */
router.get("/:id/slots", async (req: Request, res: Response) => {
  const date = String(req.query.date ?? "");
  if (!isValidDateStr(date)) {
    throw badRequest("VALIDATION_ERROR", "Query param date must be YYYY-MM-DD");
  }
  const doctor = await prisma.doctor.findUnique({
    where: { id: String(req.params.id) },
    include: { schedules: true },
  });
  if (!doctor) throw notFound("Doctor not found");
  const booked = await prisma.appointment.findMany({
    where: {
      doctorId: doctor.id,
      date: parseDate(date),
      status: { notIn: ["CANCELLED", "NO_SHOW"] },
    },
    select: { slotTime: true },
  });
  const slots = generateSlots(doctor.schedules, date, booked.map((b) => b.slotTime));
  res.json({ data: { date, slots } });
});

export default router;
