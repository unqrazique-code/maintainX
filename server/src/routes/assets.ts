import { Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";
import { writeAudit } from "../audit";
import { requireAuth, requireRole } from "../middleware/auth";
import { HttpError, wrap } from "../middleware/error";

export const assetsRouter = Router();
assetsRouter.use(requireAuth);

const createSchema = z.object({
  assetCode: z.string().trim().min(1).max(50),
  name: z.string().trim().min(1).max(120),
  category: z.string().trim().min(1).max(80),
  location: z.string().trim().min(1).max(120),
  serialNumber: z.string().trim().max(80).optional(),
  purchaseDate: z.coerce.date().optional(),
  condition: z.enum(["GOOD", "FAIR", "POOR", "OUT_OF_SERVICE"]).default("GOOD"),
});

assetsRouter.get(
  "/",
  wrap(async (req, res) => {
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
    const assets = await prisma.asset.findMany({
      where: search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { assetCode: { contains: search, mode: "insensitive" } },
              { category: { contains: search, mode: "insensitive" } },
            ],
          }
        : undefined,
      orderBy: { assetCode: "asc" },
    });
    res.json(assets);
  })
);

assetsRouter.post(
  "/",
  requireRole("ADMIN", "MANAGER"),
  wrap(async (req, res) => {
    const data = createSchema.parse(req.body);
    try {
      const asset = await prisma.$transaction(async (tx) => {
        const created = await tx.asset.create({ data });
        await writeAudit(tx, {
          actorId: req.user!.id,
          entityType: "Asset",
          entityId: created.id,
          action: "CREATE",
          newValue: { assetCode: created.assetCode, name: created.name },
        });
        return created;
      });
      res.status(201).json(asset);
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
        throw new HttpError(409, "An asset with this code already exists");
      }
      throw e;
    }
  })
);

assetsRouter.get(
  "/:id",
  wrap(async (req, res) => {
    const id = Number(req.params.id);
    const asset = await prisma.asset.findUnique({
      where: { id },
      include: {
        requests: {
          orderBy: { createdAt: "desc" },
          include: { workOrder: { select: { id: true, status: true, completedAt: true } } },
        },
      },
    });
    if (!asset) throw new HttpError(404, "Asset not found");
    res.json(asset);
  })
);

const patchSchema = createSchema.partial().omit({ assetCode: true });

assetsRouter.patch(
  "/:id",
  requireRole("ADMIN", "MANAGER"),
  wrap(async (req, res) => {
    const id = Number(req.params.id);
    const data = patchSchema.parse(req.body);
    const existing = await prisma.asset.findUnique({ where: { id } });
    if (!existing) throw new HttpError(404, "Asset not found");
    const updated = await prisma.$transaction(async (tx) => {
      const a = await tx.asset.update({ where: { id }, data });
      await writeAudit(tx, {
        actorId: req.user!.id,
        entityType: "Asset",
        entityId: id,
        action: "UPDATE",
        oldValue: JSON.parse(JSON.stringify(existing)),
        newValue: JSON.parse(JSON.stringify(a)),
      });
      return a;
    });
    res.json(updated);
  })
);
