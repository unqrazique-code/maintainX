import { Prisma } from "@prisma/client";

type Tx = Prisma.TransactionClient;

/** Writes one audit entry. Call it inside the same transaction as the change. */
export function writeAudit(
  tx: Tx,
  entry: {
    actorId: number;
    entityType: string;
    entityId: number;
    action: string;
    oldValue?: Prisma.InputJsonValue;
    newValue?: Prisma.InputJsonValue;
  }
) {
  return tx.auditLog.create({ data: entry });
}
