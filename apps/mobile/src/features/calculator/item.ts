import {
  placementTierOf,
  type Detail,
  type DesignSource,
  type QuoteItemInput,
  type Shading,
  type Size,
} from '@/pricing';

/**
 * One tattoo as the editor holds it. Numeric inputs stay as text while being typed; `placement` is a
 * body-placement chip id (mapped to a pricing tier by `placementTierOf`); `minutesOverride` is null
 * while the field shows the live estimate and becomes a string once Aya edits it.
 */
export interface ItemState {
  id: string;
  description: string;
  size: Size;
  detail: Detail;
  shading: Shading;
  placement: string;
  designSource: DesignSource;
  /** Design-work minutes for a `custom_adaptation` item, as text while being typed; null otherwise. */
  designMinutes: string | null;
  minutesOverride: string | null;
}

/** The Calculator's placement chips (Calculator.html) and the time tier each maps to via `placementTierOf`. */
export const PLACEMENTS: readonly { id: string; label: string }[] = [
  { id: 'forearm', label: 'אמה' },
  { id: 'arm', label: 'זרוע' },
  { id: 'thigh', label: 'ירך' },
  { id: 'calf', label: 'שוק' },
  { id: 'shoulder', label: 'כתף' },
  { id: 'back', label: 'גב' },
  { id: 'chest', label: 'חזה' },
  { id: 'wrist', label: 'שורש כף היד' },
  { id: 'ankle', label: 'קרסול' },
  // Hard-tier locations (placementTierOf → 'hard', +30 min): harder, slower placements Aya can now price.
  { id: 'ribs', label: 'צלעות' },
  { id: 'neck', label: 'צוואר' },
  { id: 'hands', label: 'כף יד' },
  { id: 'feet', label: 'כף רגל' },
  { id: 'spine', label: 'עמוד שדרה' },
  { id: 'sternum', label: 'עצם החזה' },
];

/** A fresh tattoo, defaulting to a simple base piece (M · minimal · none · forearm · ready sketch). */
export function newItem(id: string): ItemState {
  return {
    id,
    description: '',
    size: 'M',
    detail: 'minimal',
    shading: 'none',
    placement: 'forearm',
    designSource: 'ready_sketch',
    designMinutes: null,
    minutesOverride: null,
  };
}

/** Converts the editor's item to the pricing module's input (tier resolved, override text parsed). */
export function toQuoteItem(item: ItemState): QuoteItemInput {
  const override = item.minutesOverride?.trim();
  const overrideMinutes = override ? Number.parseInt(override, 10) : Number.NaN;
  const design = item.designMinutes?.trim();
  const designMinutes = design ? Number.parseInt(design, 10) : Number.NaN;
  return {
    description: item.description,
    size: item.size,
    detail: item.detail,
    shading: item.shading,
    placement: placementTierOf(item.placement),
    designSource: item.designSource,
    designMinutes: Number.isFinite(designMinutes) ? designMinutes : null,
    estimatedMinutesOverride: Number.isFinite(overrideMinutes) ? overrideMinutes : null,
  };
}
