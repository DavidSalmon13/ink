import type { EstimateTables } from '@/api/settings';

import { roundUpTo5 } from './roundUpTo5';
import type { PlacementTier, QuoteItemInput } from './types';

/** Visit time never drops below this many minutes per item. */
const MIN_ITEM_MINUTES = 15;

/**
 * estimatedMinutes = roundUpTo5( max(15, rawMinutes) ). The additive sum is already a multiple of 5 and
 * above the floor, so these guards are no-ops for the computed estimate; they keep overrides and any
 * future non-5 table values safe.
 */
export function estimateMinutesFromProduct(rawMinutes: number): number {
  return roundUpTo5(Math.max(MIN_ITEM_MINUTES, rawMinutes));
}

/**
 * estimatedMinutes = roundUpTo5( max(15, sizeBase + detail + shading + placement) ), reading the tables.
 * Size, detail, shading and placement each ADD minutes; design-source affects price only (see `calc`).
 */
export function estimateItemMinutes(item: QuoteItemInput, tables: EstimateTables): number {
  const rawMinutes =
    tables.sizeBaseMinutes[item.size] +
    tables.detail[item.detail] +
    tables.shading[item.shading] +
    tables.placement[item.placement];
  return estimateMinutesFromProduct(rawMinutes);
}

/**
 * Maps a body-placement id (the Calculator's placement chips) to its time-estimate tier.
 * The MVP exposes the easy and medium placements as chips; the hard tier exists in the tables
 * but has no chips yet (spec Out of Scope). Unknown ids fall back to the fastest tier.
 */
const PLACEMENT_TIER: Record<string, PlacementTier> = {
  forearm: 'easy',
  arm: 'easy',
  thigh: 'easy',
  calf: 'easy',
  back: 'medium',
  shoulder: 'medium',
  chest: 'medium',
  wrist: 'medium',
  ankle: 'medium',
  ribs: 'hard',
  neck: 'hard',
  hands: 'hard',
  feet: 'hard',
  spine: 'hard',
  sternum: 'hard',
};

export function placementTierOf(placementId: string): PlacementTier {
  return PLACEMENT_TIER[placementId] ?? 'easy';
}
