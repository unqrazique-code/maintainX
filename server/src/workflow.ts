// Pure business rules for the work-order lifecycle.
// No database or Express code here, so it is easy to unit test.

export type Role = "ADMIN" | "MANAGER" | "TECHNICIAN" | "EMPLOYEE";
export type WorkOrderStatus =
  | "OPEN"
  | "ASSIGNED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CLOSED";

interface Rule {
  to: WorkOrderStatus;
  roles: Role[];
  /** If true, a TECHNICIAN may only do this on a work order assigned to them. */
  assigneeOnly?: boolean;
}

// Lifecycle: OPEN -> ASSIGNED -> IN_PROGRESS -> COMPLETED -> CLOSED
// OPEN -> ASSIGNED happens through the assign endpoint, not a status change.
const RULES: Record<WorkOrderStatus, Rule[]> = {
  OPEN: [],
  ASSIGNED: [
    { to: "IN_PROGRESS", roles: ["TECHNICIAN"], assigneeOnly: true },
  ],
  IN_PROGRESS: [
    { to: "COMPLETED", roles: ["TECHNICIAN"], assigneeOnly: true },
  ],
  COMPLETED: [
    { to: "CLOSED", roles: ["MANAGER", "ADMIN"] }, // manager verification
    { to: "IN_PROGRESS", roles: ["MANAGER", "ADMIN"] }, // send back for rework
  ],
  CLOSED: [], // closed work orders are final in this basic version
};

export type TransitionResult = { ok: true } | { ok: false; reason: string };

export function checkTransition(
  from: WorkOrderStatus,
  to: WorkOrderStatus,
  role: Role,
  isAssignee: boolean
): TransitionResult {
  const rule = RULES[from].find((r) => r.to === to);
  if (!rule) {
    return { ok: false, reason: `Cannot move a work order from ${from} to ${to}` };
  }
  if (!rule.roles.includes(role)) {
    return { ok: false, reason: `Role ${role} is not allowed to perform this transition` };
  }
  if (rule.assigneeOnly && !isAssignee) {
    return { ok: false, reason: "Only the assigned technician can do this" };
  }
  return { ok: true };
}

/** Assignment is allowed only before work is finished. */
export function canAssign(status: WorkOrderStatus): boolean {
  return status === "OPEN" || status === "ASSIGNED";
}

export function isOverdue(
  dueAt: Date | null,
  status: WorkOrderStatus,
  now: Date = new Date()
): boolean {
  if (!dueAt) return false;
  if (status === "COMPLETED" || status === "CLOSED") return false;
  return dueAt.getTime() < now.getTime();
}
