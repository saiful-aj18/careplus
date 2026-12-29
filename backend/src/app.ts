import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import { Prisma } from "@prisma/client";
import swaggerUi from "swagger-ui-express";
import { swaggerSpec } from "./swagger";
import { ApiError } from "./lib/errors";
import authRoutes from "./routes/auth";
import doctorsRoutes from "./routes/doctors";
import appointmentsRoutes from "./routes/appointments";
import queueRoutes from "./routes/queue";
import testsRoutes from "./routes/tests";
import paymentsRoutes from "./routes/payments";
import adminRoutes, { auditRouter } from "./routes/admin";

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  // Health
  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ data: { status: "ok" } });
  });
  app.get("/", (_req: Request, res: Response) => {
    res.json({ data: { service: "CarePlus API", docs: "/api-docs" } });
  });

  // Swagger UI
  app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

  // API routes
  app.use("/api/auth", authRoutes);
  app.use("/api/doctors", doctorsRoutes);
  app.use("/api/appointments", appointmentsRoutes);
  app.use("/api/queue", queueRoutes);
  app.use("/api/tests", testsRoutes);
  app.use("/api/payments", paymentsRoutes);
  app.use("/api/admin", adminRoutes);
  app.use("/api/audit-logs", auditRouter);

  // 404 for unknown API routes
  app.use("/api", (_req: Request, res: Response) => {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "Route not found" } });
  });

  // Central error handler — always { error: { code, message } }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ApiError) {
      return res.status(err.status).json({ error: { code: err.code, message: err.message } });
    }
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return res
        .status(409)
        .json({ error: { code: "CONFLICT", message: "A record with these unique values already exists" } });
    }
    console.error(err);
    return res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "Something went wrong" } });
  });

  return app;
}

export default createApp();
