import type { Quote } from '@/api/quotes';

import { agorotToShekels } from './price';

/** The appointment-editor fields a saved quote pre-fills (book-from-quote AC3, AC4); all stay editable. */
export interface QuotePrefill {
  /** The linked quote's id — serialized as the appointment's `quoteId` on save (AC4). */
  quoteId: string;
  /** תיאור קעקוע ← the quote title verbatim. */
  description: string;
  /** משך ← the quote's estimated minutes, as the field's text. */
  duration: string;
  /** מחיר מוסכם ← the quote's final price as ₪ text (reusing the editor's ₪↔agorot convention). */
  price: string;
}

/**
 * Maps a saved {@link Quote} to the editor fields it pre-fills when Aya books from it (book-from-quote AC3):
 * description from the title, duration from the server's `estimatedMinutesTotal`, price from `finalPriceAgorot`
 * (via {@link agorotToShekels}), and the quote's id carried as `quoteId` for the save payload (AC4). Pure — the
 * quote itself is never touched; the returned values are seeded into the form and remain editable.
 */
export function prefillFromQuote(quote: Quote): QuotePrefill {
  return {
    quoteId: quote.id,
    description: quote.title,
    duration: String(quote.estimatedMinutesTotal),
    price: agorotToShekels(quote.finalPriceAgorot),
  };
}
