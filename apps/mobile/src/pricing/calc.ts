import type { Settings } from '@/api/settings';

import { estimateItemMinutes } from './estimate';
import { roundUpTo50 } from './roundUpTo50';
import type { QuoteInput, QuoteItemInput, QuoteOptionsInput, QuoteBreakdown } from './types';

/** Minutes this item contributes to the visit: the manual override, else the estimate. */
function itemMinutes(item: QuoteItemInput, estimated: number): number {
  return item.estimatedMinutesOverride ?? estimated;
}

/**
 * The design fee for one item, in agorot. `custom_adaptation` (התאמה אישית) is billed by the design-work
 * time Aya entered — `round(designMinutes × designHourlyRateAgorot / 60)`, i.e. 200 ₪/hour with the seed;
 * every other source adds the flat `designFee[source]`. Never affects time (price only).
 */
function itemDesignFee(item: QuoteItemInput, settings: Settings): number {
  if (item.designSource === 'custom_adaptation') {
    const minutes = Math.max(0, item.designMinutes ?? 0);
    return Math.round((minutes * settings.designHourlyRateAgorot) / 60);
  }
  return settings.estimateTables.designFee[item.designSource] ?? 0;
}

/**
 * Agorot the discount subtracts: `round(subtotal × value/100)` for percent, `min(subtotal, value)`
 * for amount — never more than the subtotal, so the computed price never goes below 0.
 */
export function applyDiscount(subtotal: number, options: QuoteOptionsInput): number {
  switch (options.discountType) {
    case 'percent':
      return Math.round((subtotal * options.discountValue) / 100);
    case 'amount':
      return Math.min(subtotal, options.discountValue);
    default:
      return 0;
  }
}

/**
 * Prices a visit from the seeded Settings. The minimum/needle-opening fee is charged once per visit
 * (`minimumPriceAgorot`, including the first `minimumMinutes`). Design-source adds a per-item fee —
 * flat by tier, or by design-work minutes for `custom_adaptation` (see `itemDesignFee`);
 * the recommended price is rounded UP to the next 50 ₪ as the last step, which a manual override skips.
 * Every money line is an integer number of agorot and every minute an integer.
 */
export function calcQuote(input: QuoteInput, settings: Settings): QuoteBreakdown {
  const { items, options } = input;

  const itemsEstimatedMinutes = items.map((item) =>
    estimateItemMinutes(item, settings.estimateTables),
  );
  const visitMinutes = items.reduce(
    (sum, item, i) => sum + itemMinutes(item, itemsEstimatedMinutes[i]),
    0,
  );

  const extraMinutes = Math.max(0, visitMinutes - settings.minimumMinutes);
  const base =
    settings.minimumPriceAgorot + Math.round((extraMinutes * settings.hourlyRateAgorot) / 60);

  const design = items.reduce((sum, item) => sum + itemDesignFee(item, settings), 0);

  const extras = options.extraNeedles * settings.extraNeedleCostAgorot;
  const subtotal = base + design + extras;

  const discount = applyDiscount(subtotal, options);
  const discounted = Math.max(0, subtotal - discount);
  const computed = roundUpTo50(discounted);
  const final = options.priceOverrideAgorot ?? computed;

  return {
    itemsEstimatedMinutes,
    visitMinutes,
    base,
    design,
    extras,
    discount,
    subtotal,
    computed,
    final,
  };
}
