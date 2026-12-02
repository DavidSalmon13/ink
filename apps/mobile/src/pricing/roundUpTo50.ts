/** One step of the recommended-price rounding: 50 ₪ in agorot. */
const STEP_AGOROT = 5000;

/**
 * Rounds a price in agorot UP to the next multiple of 50 ₪ (the last step of the recommended price).
 * Inputs are integer agorot, so no float guard is needed; a value already on a 50 ₪ multiple stays.
 */
export function roundUpTo50(agorot: number): number {
  const rounded = Math.ceil(agorot / STEP_AGOROT) * STEP_AGOROT;
  // Math.ceil yields -0 for inputs at/just below 0; normalise so the result compares equal to 0.
  return rounded === 0 ? 0 : rounded;
}
