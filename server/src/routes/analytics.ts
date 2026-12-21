import { Router } from "express";
import { prisma } from "../db";
import { requireAuth, requireRole } from "../middleware/auth";
import { wrap } from "../middleware/error";

export const analyticsRouter = Router();

analyticsRouter.get(
  "/maintenance",
  requireAuth,
  requireRole("MANAGER", "ADMIN"),
  wrap(async (_req, res) => {
    const now = new Date();
    const [assetCount, pendingRequests, openWorkOrders, overdue, completed, finished] =
      await Promise.all([
        prisma.asset.count(),
        prisma.maintenanceRequest.count({ where: { status: "PENDING" } }),
        prisma.workOrder.count({ where: { status: { in: ["OPEN", "ASSIGNED", "IN_PROGRESS"] } } }),
        prisma.workOrder.count({
          where: { dueAt: { lt: now }, status: { in: ["OPEN", "ASSIGNED", "IN_PROGRESS"] } },
        }),
        prisma.workOrder.count({ where: { status: { in: ["COMPLETED", "CLOSED"] } } }),
        prisma.workOrder.findMany({
          where: { completedAt: { not: null } },
          select: { createdAt: true, completedAt: true },
        }),
      ]);

    const totalMs = finished.reduce(
      (sum, w) => sum + (w.completedAt!.getTime() - w.createdAt.getTime()),
      0
    );
    const avgRepairHours = finished.length
      ? Math.round((totalMs / finished.length / 36e5) * 10) / 10
      : null;

    res.json({ assetCount, pendingRequests, openWorkOrders, overdue, completed, avgRepairHours });
  })
);
