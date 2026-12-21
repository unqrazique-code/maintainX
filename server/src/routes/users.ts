import { Router } from "express";
import { prisma } from "../db";
import { requireAuth, requireRole } from "../middleware/auth";
import { wrap } from "../middleware/error";

export const usersRouter = Router();

// Managers need the technician list to assign work.
usersRouter.get(
  "/technicians",
  requireAuth,
  requireRole("MANAGER", "ADMIN"),
  wrap(async (_req, res) => {
    const technicians = await prisma.user.findMany({
      where: { role: "TECHNICIAN", active: true },
      select: { id: true, name: true, email: true },
      orderBy: { name: "asc" },
    });
    res.json(technicians);
  })
);
