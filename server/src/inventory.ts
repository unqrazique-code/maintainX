// Pure rule for safe stock consumption. No database code here, so it is
// trivial to unit test the one rule that matters most: stock never goes
// negative, no matter how many requests arrive at once.

export type ConsumeResult =
  | { ok: true; newQuantity: number }
  | { ok: false; reason: string };

export function checkConsume(currentQuantity: number, amount: number): ConsumeResult {
  if (amount <= 0) {
    return { ok: false, reason: "Quantity to consume must be greater than zero" };
  }
  if (amount > currentQuantity) {
    return {
      ok: false,
      reason: `Only ${currentQuantity} in stock, cannot consume ${amount}`,
    };
  }
  return { ok: true, newQuantity: currentQuantity - amount };
}

export function isLowStock(quantity: number, reorderLevel: number): boolean {
  return quantity <= reorderLevel;
}
