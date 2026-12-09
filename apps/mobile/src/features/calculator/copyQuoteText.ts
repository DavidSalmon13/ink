import type { QuoteBreakdown } from '@/pricing';
import { formatMoney } from '@/theme';

/**
 * The Hebrew quote text for the clipboard (AC6): just the total, `סה״כ: <total> ₪`. Plain text for
 * WhatsApp/Instagram — no client, nothing saved. Aya asked to drop the itemized breakdown (per-tattoo
 * lines and visit length) as excessive detail; only the price is copied.
 */
export function copyQuoteText(breakdown: QuoteBreakdown): string {
  return `סה״כ: ${formatMoney(breakdown.final)}`;
}
