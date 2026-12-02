package app.ink.api.pricing;

/** Rounds a price in agorot up to the next multiple of 50 ₪ — the last step of the recommended price. */
public final class RoundUpTo50 {

	/** One step of the recommended-price rounding: 50 ₪ in agorot. */
	private static final long STEP_AGOROT = 5000;

	private RoundUpTo50() {
	}

	/**
	 * Rounds {@code agorot} UP to the next multiple of 50 ₪ (5000 agorot). Inputs are integer agorot, so the
	 * ceiling is exact integer arithmetic (no float guard); a value already on a 50 ₪ multiple stays, and 0 → 0.
	 */
	public static long roundUpTo50(long agorot) {
		long steps = (agorot + STEP_AGOROT - 1) / STEP_AGOROT;
		return steps * STEP_AGOROT;
	}
}
