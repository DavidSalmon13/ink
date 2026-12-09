package app.ink.api.pricing;

import java.util.ArrayList;
import java.util.List;

/**
 * The authoritative visit pricing. The minimum/needle-opening fee is charged once per visit; every money line
 * is an integer number of agorot and every minute an integer. Mirrors the TypeScript {@code calcQuote}.
 */
public final class PricingCalculator {

	private PricingCalculator() {
	}

	/**
	 * The design fee for one item, in agorot. {@code custom_adaptation} (התאמה אישית) is billed by the design-work
	 * time Aya entered — {@code round(designMinutes × designHourlyRateAgorot / 60)}, i.e. 200 ₪/hour with the seed;
	 * every other source adds the flat {@code designFee[source]}. Never affects time (price only).
	 */
	static long designFee(QuoteInput.Item item, PricingSettings settings) {
		if ("custom_adaptation".equals(item.designSource())) {
			int minutes = Math.max(0, item.designMinutes() != null ? item.designMinutes() : 0);
			return Math.round((double) minutes * settings.designHourlyRateAgorot() / 60.0);
		}
		return settings.estimateTables().designFee().getOrDefault(item.designSource(), 0L);
	}

	/** Agorot the discount subtracts: round(subtotal × value/100) for percent, min(subtotal, value) for amount. */
	public static long applyDiscount(long subtotal, QuoteInput.Options options) {
		return switch (options.discountType()) {
			case "percent" -> Math.round((double) subtotal * options.discountValue() / 100.0);
			case "amount" -> Math.min(subtotal, options.discountValue());
			default -> 0L;
		};
	}

	/** Prices a visit from the seeded Settings. */
	public static QuoteBreakdown calcQuote(QuoteInput input, PricingSettings settings) {
		List<QuoteInput.Item> items = input.items();

		List<Integer> itemsEstimatedMinutes = new ArrayList<>(items.size());
		int visitMinutes = 0;
		for (QuoteInput.Item item : items) {
			int estimated = Estimate.estimateItemMinutes(item, settings.estimateTables());
			itemsEstimatedMinutes.add(estimated);
			Integer override = item.estimatedMinutesOverride();
			visitMinutes += override != null ? override : estimated;
		}

		long extraMinutes = Math.max(0, visitMinutes - settings.minimumMinutes());
		long base = settings.minimumPriceAgorot()
				+ Math.round((double) (extraMinutes * settings.hourlyRateAgorot()) / 60.0);

		long design = 0;
		for (QuoteInput.Item item : items) {
			design += designFee(item, settings);
		}

		long extras = (long) input.options().extraNeedles() * settings.extraNeedleCostAgorot();
		long subtotal = base + design + extras;

		long discount = applyDiscount(subtotal, input.options());
		long discounted = Math.max(0, subtotal - discount);
		long computed = RoundUpTo50.roundUpTo50(discounted);
		Long override = input.options().priceOverrideAgorot();
		long finalPrice = override != null ? override : computed;

		return new QuoteBreakdown(itemsEstimatedMinutes, visitMinutes, base, design, extras, discount, subtotal,
				computed, finalPrice);
	}
}
