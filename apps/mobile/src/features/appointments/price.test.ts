// covers AC6 (agreed price is serialized to integer agorot, ≥ 0); tasks T2 (these failing tests) +
// T6 (the helpers that make them pass).
//
// Reuses the calculator's ₪↔agorot convention (features/calculator/calculatorState.ts): a shekel string
// → integer agorot via ×100 rounded, rejecting blanks and negatives; and the inverse for edit prefill.
import { describe, expect, it } from '@jest/globals';

import { agorotToShekels, shekelsToAgorot } from './price';

describe('shekelsToAgorot — ₪ text → integer agorot (AC6)', () => {
  it.each([
    ['500', 50000],
    ['500.50', 50050],
    ['500.05', 50005],
    ['0', 0],
    ['19.99', 1999],
    ['  42  ', 4200],
  ])('%s → %s agorot', (text, expected) => {
    expect(shekelsToAgorot(text)).toBe(expected);
  });

  it.each([
    ['empty', ''],
    ['whitespace', '   '],
    ['non-numeric', 'abc'],
    ['negative', '-5'],
  ])('rejects %s → null', (_label, text) => {
    expect(shekelsToAgorot(text)).toBeNull();
  });
});

describe('agorotToShekels — integer agorot → ₪ text for prefill (AC6)', () => {
  it.each([
    [50000, '500'],
    [50050, '500.5'],
    [50005, '500.05'],
    [0, '0'],
    [1999, '19.99'],
  ])('%s agorot → %s', (agorot, expected) => {
    expect(agorotToShekels(agorot)).toBe(expected);
  });

  it('throws on a non-integer', () => {
    expect(() => agorotToShekels(500.5)).toThrow();
  });
});

describe('round-trips (AC6)', () => {
  it.each([0, 1999, 50000, 50005, 50050, 123456])(
    '%s agorot survives agorot → ₪ → agorot',
    (agorot) => {
      expect(shekelsToAgorot(agorotToShekels(agorot))).toBe(agorot);
    },
  );
});
