// covers AC5 (the editor composes a DST-correct Asia/Jerusalem `startAt` instant and blocks invalid
// date/time); tasks T1 (these failing tests) + T5 (the composer that makes them pass).
//
// Israel is UTC+2 in winter (standard) and UTC+3 in summer (DST, last Fri of March → last Sun of Oct),
// so the same wall-clock time maps to a different UTC instant depending on the date. Every expected
// instant below is hand-derived from that offset.
import { describe, expect, it } from '@jest/globals';

import { composeIsraelStartAt } from './calendarDates';

describe('composeIsraelStartAt — valid wall time → UTC instant (AC5)', () => {
  it('winter time uses the UTC+2 offset', () => {
    // 2026-01-15 14:30 Israel standard time → 12:30 UTC
    const result = composeIsraelStartAt(2026, 1, 15, 14, 30);
    expect(result).toEqual({ ok: true, iso: '2026-01-15T12:30:00.000Z' });
  });

  it('summer time uses the UTC+3 offset (DST)', () => {
    // 2026-07-15 14:30 Israel daylight time → 11:30 UTC
    const result = composeIsraelStartAt(2026, 7, 15, 14, 30);
    expect(result).toEqual({ ok: true, iso: '2026-07-15T11:30:00.000Z' });
  });

  it('Israel midnight resolves to the previous UTC day in winter', () => {
    // 2026-01-15 00:00 Israel → 22:00 UTC on the 14th
    const result = composeIsraelStartAt(2026, 1, 15, 0, 0);
    expect(result).toEqual({ ok: true, iso: '2026-01-14T22:00:00.000Z' });
  });

  it('handles a leap day', () => {
    // 2028-02-29 09:00 Israel (winter, UTC+2) → 07:00 UTC
    const result = composeIsraelStartAt(2028, 2, 29, 9, 0);
    expect(result).toEqual({ ok: true, iso: '2028-02-29T07:00:00.000Z' });
  });
});

describe('composeIsraelStartAt — rejects invalid components (AC5)', () => {
  it.each([
    ['month 0', [2026, 0, 15, 10, 0]],
    ['month 13', [2026, 13, 15, 10, 0]],
    ['day 0', [2026, 1, 0, 10, 0]],
    ['day 32', [2026, 1, 32, 10, 0]],
    ['Feb 30 (not a real date)', [2026, 2, 30, 10, 0]],
    ['Feb 29 in a non-leap year', [2027, 2, 29, 10, 0]],
    ['hour 24', [2026, 1, 15, 24, 0]],
    ['negative hour', [2026, 1, 15, -1, 0]],
    ['minute 60', [2026, 1, 15, 10, 60]],
    ['non-integer day', [2026, 1, 15.5, 10, 0]],
  ])('%s → { ok: false }', (_label, [y, m, d, h, min]) => {
    expect(composeIsraelStartAt(y, m, d, h, min)).toEqual({ ok: false });
  });
});
