import { Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";
import { writeAudit } from "../audit";
import { requireAuth, requireRole } from "../middleware/auth";
import { HttpError, wrap } from "../middleware/error";
import { canAssign, checkTransition, isOverdue, WorkOrderStatus } from "../workflow";

export const workOrdersRouter = Router();
workOrdersRouter.use(requireAuth);

const include = {
  request: {
    select: {
      id: true,
      title: true,
      description: true,
      asset: { select: { id: true, assetCode: true, name: true, location: true } },
      requester: { select: { id: true, name: true } },
    },
  },
  technician: { select: { id: true, name: true } },
} satisfies Prisma.WorkOrderInclude;

function withOverdue<T extends { dueAt: Date | null; status: WorkOrderStatus }>(wo: T) {
  return { ...wo, overdue: isOverdue(wo.dueAt, wo.status) };
}

/** Who may see a given work order. */
function canView(
  user: { id: number; role: string },
  wo: { assignedTechnicianId: number | null; request: { requester: { id: number } } }
) {
  if (user.role === "ADMIN" || user.role === "MANAGER") return true;
  if (user.role === "TECHNICIAN") return wo.assignedTechnicianId === user.id;
  return wo.request.requester.id === user.id;
}

async function assertActiveTechnician(id: number) {
  const tech = await prisma.user.findUnique({ where: { id } });
  if (!tech || tech.role !== "TECHNICIAN" || !tech.active) {
    throw new HttpError(400, "Selected user is not an active technician");
  }
}

const createSchema = z.object({
  requestId: z.number().int().positive(),
  technicianId: z.number().int().positive().optional(),
  dueAt: z.coerce.date().optional(),
  instructions: z.string().trim().max(2000).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).optional(),
});

// Create a work order from an APPROVED request.
workOrdersRouter.post(
  "/",
  requireRole("MANAGER", "ADMIN"),
  wrap(async (req, res) => {
    const data = createSchema.parse(req.body);
    if (data.technicianId) await assertActiveTechnician(data.technicianId);

    try {
      const wo = await prisma.$transaction(async (tx) => {
        const request = await tx.maintenanceRequest.findUnique({ where: { id: data.requestId } });
        if (!request) throw new HttpError(404, "Request not found");
        if (request.status !== "APPROVED") {
          throw new HttpError(409, "Only approved requests can become work orders");
        }
        const created = await tx.workOrder.create({
          data: {
            requestId: request.id,
            assignedTechnicianId: data.technicianId,
            status: data.technicianId ? "ASSIGNED" : "OPEN",
            priority: data.priority ?? request.priority,
            instructions: data.instructions,
            dueAt: data.dueAt,
          },
        });
        await writeAudit(tx, {
          actorId: req.user!.id,
          entityType: "WorkOrder",
          entityId: created.id,
          action: "CREATE",
          newValue: { status: created.status, technicianId: data.technicianId ?? null },
        });
        return created;
      });
      res.status(201).json(wo);
    } catch (e) {
      // requestId is unique: a request can only have one work order.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
        throw new HttpError(409, "A work order already exists for this request");
      }
      throw e;
    }
  })
);

workOrdersRouter.get(
  "/",
  wrap(async (req, res) => {
    const u = req.user!;
    const where: Prisma.WorkOrderWhereInput =
      u.role === "TECHNICIAN"
        ? { assignedTechnicianId: u.id }
        : u.role === "EMPLOYEE"
        ? { request: { requesterId: u.id } }
        : {};
    const items = await prisma.workOrder.findMany({
      where,
      include,
      orderBy: { createdAt: "desc" },
    });
    res.json(items.map(withOverdue));
  })
);

workOrdersRouter.get(
  "/:id",
  wrap(async (req, res) => {
    const id = Number(req.params.id);
    const wo = await prisma.workOrder.findUnique({
      where: { id },
      include: {
        ...include,
        updates: { orderBy: { createdAt: "asc" }, include: { author: { select: { id: true, name: true } } } },
      },
    });
    if (!wo || !canView(req.user!, wo)) throw new HttpError(404, "Work order not found");
    res.json(withOverdue(wo));
  })
);

const assignSchema = z.object({ technicianId: z.number().int().positive() });

workOrdersRouter.post(
  "/:id/assign",
  requireRole("MANAGER", "ADMIN"),
  wrap(async (req, res) => {
    const id = Number(req.params.id);
    const { technicianId } = assignSchema.parse(req.body);
    await assertActiveTechnician(technicianId);

    const updated = await prisma.$transaction(async (tx) => {
      const wo = await tx.workOrder.findUnique({ where: { id } });
      if (!wo) throw new HttpError(404, "Work order not found");
      if (!canAssign(wo.status)) {
        throw new HttpError(409, `Cannot reassign a work order that is ${wo.status}`);
      }
      const result = await tx.workOrder.update({
        where: { id },
        data: { assignedTechnicianId: technicianId, status: "ASSIGNED" },
      });
      await writeAudit(tx, {
        actorId: req.user!.id,
        entityType: "WorkOrder",
        entityId: id,
        action: "ASSIGN",
        oldValue: { technicianId: wo.assignedTechnicianId, status: wo.status },
        newValue: { technicianId, status: "ASSIGNED" },
      });
      return result;
    });
    res.json(updated);
  })
);

const statusSchema = z.object({
  status: z.enum(["IN_PROGRESS", "COMPLETED", "CLOSED"]),
  note: z.string().trim().max(1000).optional(),
});

workOrdersRouter.patch(
  "/:id/status",
  wrap(async (req, res) => {
    const id = Number(req.params.id);
    const { status: to, note } = statusSchema.parse(req.body);
    const user = req.user!;

    const updated = await prisma.$transaction(async (tx) => {
      const wo = await tx.workOrder.findUnique({ where: { id } });
      if (!wo) throw new HttpError(404, "Work order not found");

      const check = checkTransition(
        wo.status,
        to,
        user.role,
        wo.assignedTechnicianId === user.id
      );
      if (!check.ok) throw new HttpError(403, check.reason);

      const now = new Date();
      const result = await tx.workOrder.update({
        where: { id },
        data: {
          status: to,
          completedAt: to === "COMPLETED" ? now : to === "IN_PROGRESS" ? null : undefined,
          closedAt: to === "CLOSED" ? now : undefined,
        },
      });
      if (note) {
        await tx.workOrderUpdate.create({ data: { workOrderId: id, authorId: user.id, note } });
      }
      await writeAudit(tx, {
        actorId: user.id,
        entityType: "WorkOrder",
        entityId: id,
        action: "STATUS_CHANGE",
        oldValue: { status: wo.status },
        newValue: { status: to, note: note ?? null },
      });
      return result;
    });
    res.json(updated);
  })
);

const noteSchema = z.object({ note: z.string().trim().min(1).max(1000) });

workOrdersRouter.post(
  "/:id/updates",
  wrap(async (req, res) => {
    const id = Number(req.params.id);
    const { note } = noteSchema.parse(req.body);
    const user = req.user!;
    const wo = await prisma.workOrder.findUnique({ where: { id } });
    if (!wo) throw new HttpError(404, "Work order not found");

    const allowed =
      user.role === "ADMIN" ||
      user.role === "MANAGER" ||
      (user.role === "TECHNICIAN" && wo.assignedTechnicianId === user.id);
    if (!allowed) throw new HttpError(403, "You cannot add notes to this work order");

    const update = await prisma.workOrderUpdate.create({
      data: { workOrderId: id, authorId: user.id, note },
    });
    res.status(201).json(update);
  })
);
