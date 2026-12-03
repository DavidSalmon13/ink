// covers book-from-quote AC3 (selecting a quote pre-fills description ← title, duration ←
// estimatedMinutesTotal, price ← finalPriceAgorot) and AC4 (the linked quote's id is carried as quoteId).
// tasks T2 (these failing tests) + the prefillFromQuote mapper that makes them pass.
import { describe, expect, it } from '@jest/globals';

import type { Quote } from '@/api/quotes';

import { prefillFromQuote } from './prefillFromQuote';

/** A complete {@link Quote} for the mapper under test; only the four read fields matter, the rest are filler. */
function makeQuote(overrides: Partial<Quote> = {}): Quote {
  return {
    id: 'q-1',
    version: 3,
    createdAt: '2026-11-20T10:00:00.000Z',
    updatedAt: '2026-11-20T10:00:00.000Z',
    clientId: 'c-1',
    title: 'ורד עם גבעול + דובדבנים',
    notes: null,
    discountType: 'none',
    discountValue: 0,
    extraNeedles: 0,
    priceOverrideAgorot: null,
    computedPriceAgorot: 100000,
    finalPriceAgorot: 100000,
    estimatedMinutesTotal: 120,
    items: [],
    ...overrides,
  };
}

describe('prefillFromQuote — a saved quote → the editor fields (AC3, AC4)', () => {
  it('carries the quote id as quoteId (AC4)', () => {
    expect(prefillFromQuote(makeQuote({ id: 'q-42' })).quoteId).toBe('q-42');
  });

  it('pre-fills description from the quote title verbatim (AC3)', () => {
    expect(prefillFromQuote(makeQuote({ title: 'דרקון על הגב' })).description).toBe('דרקון על הגב');
  });

  it('pre-fills duration as the string of estimatedMinutesTotal (AC3)', () => {
    expect(prefillFromQuote(makeQuote({ estimatedMinutesTotal: 90 })).duration).toBe('90');
  });

  it('pre-fills price as the ₪ text of finalPriceAgorot (AC3)', () => {
    expect(prefillFromQuote(makeQuote({ finalPriceAgorot: 100000 })).price).toBe('1000');
    expect(prefillFromQuote(makeQuote({ finalPriceAgorot: 50050 })).price).toBe('500.5');
  });

  it('maps every field of a realistic quote at once', () => {
    expect(
      prefillFromQuote(
        makeQuote({ id: 'q-7', title: 'ורד', estimatedMinutesTotal: 75, finalPriceAgorot: 42000 }),
      ),
    ).toEqual({ quoteId: 'q-7', description: 'ורד', duration: '75', price: '420' });
  });
});
