import { describe, expect, it } from "vitest";
import { checkConsume, isLowStock } from "./inventory";

describe("checkConsume", () => {
  it("allows consuming less than or equal to what is in stock", () => {
    expect(checkConsume(10, 3)).toEqual({ ok: true, newQuantity: 7 });
    expect(checkConsume(5, 5)).toEqual({ ok: true, newQuantity: 0 });
  });

  it("rejects consuming more than is in stock", () => {
    const r = checkConsume(2, 3);
    expect(r.ok).toBe(false);
  });

  it("never allows the result to go negative", () => {
    const r = checkConsume(0, 1);
    expect(r.ok).toBe(false);
  });

  it("rejects zero or negative amounts", () => {
    expect(checkConsume(10, 0).ok).toBe(false);
    expect(checkConsume(10, -5).ok).toBe(false);
  });

  // This is the scenario the real endpoint has to protect against:
  // two technicians both try to take the last 3 parts "at the same time".
  // The rule itself is simple; what makes it safe in practice is that the
  // route (see routes/inventory.ts) reads the current quantity and writes
  // the new one inside a single database transaction with a row lock, so
  // these two checks can never both see "3 in stock" and both succeed.
  it("simulates two concurrent requests against the same stock", () => {
    let stock = 3;

    const first = checkConsume(stock, 3);
    if (first.ok) stock = first.newQuantity;

    // By the time the second request's transaction gets the lock, it must
    // see the already-updated quantity (0), not the stale value (3).
    const second = checkConsume(stock, 3);

    expect(first.ok).toBe(true);
    expect(second.ok).toBe(false);
    expect(stock).toBe(0);
  });
});

describe("isLowStock", () => {
  it("flags stock at or below the reorder level", () => {
    expect(isLowStock(5, 5)).toBe(true);
    expect(isLowStock(4, 5)).toBe(true);
    expect(isLowStock(6, 5)).toBe(false);
  });
});
