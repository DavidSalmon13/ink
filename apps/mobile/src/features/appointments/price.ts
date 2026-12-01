/**
 * The agreed-price field's ₪↔agorot conversion for the appointment editor (appointment-editor AC6). Money is
 * stored as integer agorot (CLAUDE.md), so the entered shekels are ×100 rounded, and an edited appointment's
 * `agreedPriceAgorot` is turned back into the plain shekel text the field shows. Reuses the calculator's
 * convention (`features/calculator/calculatorState.ts` `shekelsToAgorot`) so the two never drift.
 */

/** Shekels as typed → integer agorot, or null when the field is empty or not a non-negative number. */
export function shekelsToAgorot(text: string): number | null {
  const n = Number.parseFloat(text);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
}

/** Integer agorot → the plain shekel text the price field prefills with (no currency symbol, no padding). */
export function agorotToShekels(agorot: number): string {
  if (!Number.isInteger(agorot)) {
    throw new Error(`agorotToShekels: agorot must be an integer, got ${agorot}`);
  }
  return String(Number((agorot / 100).toFixed(2)));
}
