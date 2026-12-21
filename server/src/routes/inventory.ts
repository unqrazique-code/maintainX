import { Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";
import { writeAudit } from "../audit";
import { checkConsume, isLowStock } from "../inventory";
import { requireAuth, requireRole } from "../middleware/auth";
import { HttpError, wrap } from "../middleware/error";

export const inventoryRouter = Router();
inventoryRouter.use(requireAuth);

inventoryRouter.get(
  "/",
  wrap(async (_req, res) => {
    const items = await prisma.inventoryItem.findMany({ orderBy: { partCode: "asc" } });
    res.json(items.map((i) => ({ ...i, lowStock: isLowStock(i.quantity, i.reorderLevel) })));
  })
);

const createSchema = z.object({
  partCode: z.string().trim().min(1).max(50),
  name: z.string().trim().min(1).max(120),
  quantity: z.number().int().min(0).default(0),
  reorderLevel: z.number().int().min(0).default(5),
});

inventoryRouter.post(
  "/",
  requireRole("ADMIN", "MANAGER"),
  wrap(async (req, res) => {
    const data = createSchema.parse(req.body);
    try {
      const item = await prisma.inventoryItem.create({ data });
      res.status(201).json(item);
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
        throw new HttpError(409, "A part with this code already exists");
      }
      throw e;
    }
  })
);

const restockSchema = z.object({ quantity: z.number().int().positive() });

// Add stock (deliveries, corrections). Simpler than consuming: no risk of
// going negative, but still logged as a transaction for a full history.
inventoryRouter.post(
  "/:id/restock",
  requireRole("ADMIN", "MANAGER"),
  wrap(async (req, res) => {
    const id = Number(req.params.id);
    const { quantity } = restockSchema.parse(req.body);

    const updated = await prisma.$transaction(async (tx) => {
      const item = await tx.inventoryItem.findUnique({ where: { id } });
      if (!item) throw new HttpError(404, "Part not found");

      const result = await tx.inventoryItem.update({
        where: { id },
        data: { quantity: { increment: quantity } },
      });
      await tx.inventoryTransaction.create({
        data: { itemId: id, quantity, reason: "RESTOCK" },
      });
      await writeAudit(tx, {
        actorId: req.user!.id,
        entityType: "InventoryItem",
        entityId: id,
        action: "RESTOCK",
        oldValue: { quantity: item.quantity },
        newValue: { quantity: result.quantity },
      });
      return result;
    });
    res.json(updated);
  })
);

const consumeSchema = z.object({
  quantity: z.number().int().positive(),
  workOrderId: z.number().int().positive(),
});

// Consume stock against a work order. This is the operation that must stay
// correct even when two technicians submit at the exact same moment.
//
// How it stays safe: `SELECT ... FOR UPDATE` inside the transaction locks
// that one inventory row. If two requests arrive together, the database
// itself makes the second one wait until the first transaction commits or
// rolls back - it cannot read the quantity until the lock is released, so
// it always sees the up-to-date number, never a stale one. That is what
// actually prevents the "two people take the last part" bug; the
// `checkConsume` rule itself (see inventory.ts) is just arithmetic.
inventoryRouter.post(
  "/:id/consume",
  wrap(async (req, res) => {
    const id = Number(req.params.id);
    const { quantity, workOrderId } = consumeSchema.parse(req.body);
    const user = req.user!;

    const allowedRole = user.role === "TECHNICIAN" || user.role === "MANAGER" || user.role === "ADMIN";
    if (!allowedRole) throw new HttpError(403, "You cannot record parts usage");

    const updated = await prisma.$transaction(async (tx) => {
      // Row-level lock: no other transaction can read or write this item
      // until this one finishes. $queryRaw is needed here because Prisma's
      // normal query API has no "SELECT ... FOR UPDATE" of its own.
      const locked = await tx.$queryRaw<{ id: number; quantity: number }[]>(
        Prisma.sql`SELECT id, quantity FROM "InventoryItem" WHERE id = ${id} FOR UPDATE`
      );
      const item = locked[0];
      if (!item) throw new HttpError(404, "Part not found");

      const check = checkConsume(item.quantity, quantity);
      if (!check.ok) throw new HttpError(409, check.reason);

      const workOrder = await tx.workOrder.findUnique({ where: { id: workOrderId } });
      if (!workOrder) throw new HttpError(404, "Work order not found");

      const result = await tx.inventoryItem.update({
        where: { id },
        data: { quantity: check.newQuantity },
      });
      await tx.inventoryTransaction.create({
        data: { itemId: id, workOrderId, quantity: -quantity, reason: "WORK_ORDER_USE" },
      });
      await writeAudit(tx, {
        actorId: user.id,
        entityType: "InventoryItem",
        entityId: id,
        action: "CONSUME",
        oldValue: { quantity: item.quantity },
        newValue: { quantity: result.quantity, workOrderId },
      });
      return result;
    });

    res.json({ ...updated, lowStock: isLowStock(updated.quantity, updated.reorderLevel) });
  })
);
