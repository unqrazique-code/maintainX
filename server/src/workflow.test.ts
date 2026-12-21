import { describe, expect, it } from "vitest";
import { canAssign, checkTransition, isOverdue } from "./workflow";

describe("checkTransition", () => {
  it("lets the assigned technician start work", () => {
    expect(checkTransition("ASSIGNED", "IN_PROGRESS", "TECHNICIAN", true).ok).toBe(true);
  });

  it("blocks a technician who is not assigned", () => {
    const r = checkTransition("ASSIGNED", "IN_PROGRESS", "TECHNICIAN", false);
    expect(r.ok).toBe(false);
  });

  it("blocks employees from any transition", () => {
    expect(checkTransition("COMPLETED", "CLOSED", "EMPLOYEE", false).ok).toBe(false);
    expect(checkTransition("ASSIGNED", "IN_PROGRESS", "EMPLOYEE", false).ok).toBe(false);
  });

  it("only managers/admins can close a completed work order", () => {
    expect(checkTransition("COMPLETED", "CLOSED", "TECHNICIAN", true).ok).toBe(false);
    expect(checkTransition("COMPLETED", "CLOSED", "MANAGER", false).ok).toBe(true);
    expect(checkTransition("COMPLETED", "CLOSED", "ADMIN", false).ok).toBe(true);
  });

  it("allows a manager to send completed work back for rework", () => {
    expect(checkTransition("COMPLETED", "IN_PROGRESS", "MANAGER", false).ok).toBe(true);
  });

  it("rejects skipping steps", () => {
    expect(checkTransition("ASSIGNED", "COMPLETED", "TECHNICIAN", true).ok).toBe(false);
    expect(checkTransition("IN_PROGRESS", "CLOSED", "MANAGER", false).ok).toBe(false);
  });

  it("never reopens a closed work order", () => {
    expect(checkTransition("CLOSED", "IN_PROGRESS", "ADMIN", false).ok).toBe(false);
  });
});

describe("canAssign", () => {
  it("allows assignment only before work is finished", () => {
    expect(canAssign("OPEN")).toBe(true);
    expect(canAssign("ASSIGNED")).toBe(true);
    expect(canAssign("IN_PROGRESS")).toBe(false);
    expect(canAssign("CLOSED")).toBe(false);
  });
});

describe("isOverdue", () => {
  const now = new Date("2026-01-10T00:00:00Z");
  it("is overdue when past due and unfinished", () => {
    expect(isOverdue(new Date("2026-01-09T00:00:00Z"), "IN_PROGRESS", now)).toBe(true);
  });
  it("is not overdue once completed", () => {
    expect(isOverdue(new Date("2026-01-09T00:00:00Z"), "COMPLETED", now)).toBe(false);
  });
  it("is not overdue without a due date or before it", () => {
    expect(isOverdue(null, "OPEN", now)).toBe(false);
    expect(isOverdue(new Date("2026-01-11T00:00:00Z"), "OPEN", now)).toBe(false);
  });
});
