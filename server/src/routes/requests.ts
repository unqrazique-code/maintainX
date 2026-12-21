import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";
import { writeAudit } from "../audit";
import { requireAuth, requireRole } from "../middleware/auth";
import { HttpError, wrap } from "../middleware/error";

export const requestsRouter = Router();
requestsRouter.use(requireAuth);

const createSchema = z.object({
  assetId: z.number().int().positive(),
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(5).max(2000),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).default("MEDIUM"),
});

requestsRouter.post(
  "/",
  wrap(async (req, res) => {
    const data = createSchema.parse(req.body);
    const asset = await prisma.asset.findUnique({ where: { id: data.assetId } });
    if (!asset) throw new HttpError(404, "Asset not found");

    const created = await prisma.$transaction(async (tx) => {
      const r = await tx.maintenanceRequest.create({
        data: { ...data, requesterId: req.user!.id },
      });
      await writeAudit(tx, {
        actorId: req.user!.id,
        entityType: "MaintenanceRequest",
        entityId: r.id,
        action: "CREATE",
        newValue: { status: r.status, assetId: r.assetId, priority: r.priority },
      });
      return r;
    });
    res.status(201).json(created);
  })
);

requestsRouter.get(
  "/",
  wrap(async (req, res) => {
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const validStatus = ["PENDING", "APPROVED", "REJECTED"].includes(status ?? "")
      ? (status as "PENDING" | "APPROVED" | "REJECTED")
      : undefined;

    // Employees only ever see their own requests (enforced here, not in the UI).
    const ownOnly = req.user!.role === "EMPLOYEE";
    const items = await prisma.maintenanceRequest.findMany({
      where: {
        status: validStatus,
        requesterId: ownOnly ? req.user!.id : undefined,
      },
      orderBy: { createdAt: "desc" },
      include: {
        asset: { select: { id: true, assetCode: true, name: true } },
        requester: { select: { id: true, name: true } },
        workOrder: { select: { id: true, status: true } },
      },
    });
    res.json(items);
  })
);

const reviewSchema = z.object({
  decision: z.enum(["APPROVE", "REJECT"]),
  note: z.string().trim().max(500).optional(),
});

requestsRouter.post(
  "/:id/review",
  requireRole("MANAGER", "ADMIN"),
  wrap(async (req, res) => {
    const id = Number(req.params.id);
    const { decision, note } = reviewSchema.parse(req.body);

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.maintenanceRequest.findUnique({ where: { id } });
      if (!existing) throw new HttpError(404, "Request not found");
      if (existing.status !== "PENDING") {
        throw new HttpError(409, `This request was already ${existing.status.toLowerCase()}`);
      }
      const newStatus = decision === "APPROVE" ? "APPROVED" : "REJECTED";
      const r = await tx.maintenanceRequest.update({
        where: { id },
        data: { status: newStatus, reviewNote: note, reviewedById: req.user!.id },
      });
      await writeAudit(tx, {
        actorId: req.user!.id,
        entityType: "MaintenanceRequest",
        entityId: id,
        action: "REVIEW",
        oldValue: { status: existing.status },
        newValue: { status: newStatus, note: note ?? null },
      });
      return r;
    });
    res.json(updated);
  })
);
