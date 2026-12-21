import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("password123", 10);

  const users = [
    { name: "Asha Admin", email: "admin@demo.com", role: "ADMIN" },
    { name: "Manoj Manager", email: "manager@demo.com", role: "MANAGER" },
    { name: "Tara Technician", email: "tech1@demo.com", role: "TECHNICIAN" },
    { name: "Tarun Technician", email: "tech2@demo.com", role: "TECHNICIAN" },
    { name: "Esha Employee", email: "employee@demo.com", role: "EMPLOYEE" },
  ] as const;

  for (const u of users) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: { ...u, passwordHash },
    });
  }

  const assets = [
    { assetCode: "AST-001", name: "Air Compressor A", category: "Compressor", location: "Plant 1 - Bay 2" },
    { assetCode: "AST-002", name: "Conveyor Belt 3", category: "Conveyor", location: "Plant 1 - Line 3" },
    { assetCode: "AST-003", name: "Generator G1", category: "Generator", location: "Utility Room" },
    { assetCode: "AST-004", name: "HVAC Unit North", category: "HVAC", location: "Office Block - Roof" },
  ];
  for (const a of assets) {
    await prisma.asset.upsert({ where: { assetCode: a.assetCode }, update: {}, create: a });
  }

  const parts = [
    { partCode: "PRT-001", name: "Drive Belt", quantity: 8, reorderLevel: 3 },
    { partCode: "PRT-002", name: "Air Filter", quantity: 2, reorderLevel: 5 },
    { partCode: "PRT-003", name: "Bearing Set", quantity: 15, reorderLevel: 4 },
  ];
  for (const p of parts) {
    await prisma.inventoryItem.upsert({ where: { partCode: p.partCode }, update: {}, create: p });
  }

  console.log("Seeded. All demo users use password: password123");
}

main().finally(() => prisma.$disconnect());
