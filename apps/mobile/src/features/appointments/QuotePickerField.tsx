import { Fragment, useState } from 'react';
import { Pressable, View } from 'react-native';

import type { Quote } from '@/api/quotes';
// Leaf import, not the '@/features/quotes' barrel: the barrel pulls in ClientQuotes (and the whole quotes
// feature), so going through it from this sibling feature would risk a cycle (same reason as fromQuote.ts).
import { useClientQuotes } from '@/features/quotes/useClientQuotes';
import { componentMetrics as m, fontFace, Num, Text, useTheme } from '@/theme';
import { EmptyState, ErrorState, Icon, IconButton, LoadingState, Modal, Row } from '@/ui';

/** User-facing strings for the picker; exported so the tests track the real copy instead of pinning literals. */
export const QUOTE_PICKER = {
  label: 'הצעת מחיר שמורה (אופציונלי)',
  /** The pressable box that opens the chooser. */
  open: 'בחירת הצעת מחיר שמורה',
  placeholder: 'בחירת הצעה שמורה',
  modalTitle: 'בחירת הצעת מחיר',
  empty: 'אין הצעות מחיר ללקוח',
  error: 'לא הצלחנו לטעון את ההצעות',
  clear: 'הסרת הצעת המחיר',
  /** Shown while a quote is linked (mockup `.prefill`). */
  hint: 'מולא אוטומטית מההצעה — אפשר לערוך',
} as const;

/** "{title} · {minutes} דק׳" — the summary of a linked quote, matching the mockup's picker and list rows. */
function QuoteSummary({ quote, color }: { quote: Quote; color: string }) {
  return (
    <Text variant="body" numberOfLines={1} style={{ flex: 1, color }}>
      {quote.title} · <Num variant="body">{quote.estimatedMinutesTotal}</Num> דק׳
    </Text>
  );
}

export interface QuotePickerFieldProps {
  /** The appointment's chosen client; the picker is inert until one is set (quotes are per-client) (AC2). */
  clientId: string | null;
  /** The currently linked quote, or null (AC5). */
  value: Quote | null;
  onChange: (quote: Quote | null) => void;
}

/**
 * The optional "הצעת מחיר שמורה" row of CalendarNewAppointment.html (book-from-quote AC1): a field-like box
 * that, once a client is chosen, opens a chooser of that client's saved quotes (AC2). Picking one links it
 * (the editor then pre-fills description/duration/price via {@link prefillFromQuote} and sends `quoteId`); the
 * row shows the linked quote with the "מולא אוטומטית מההצעה" hint and can be cleared back to none (AC5). Built
 * from `src/ui` + theme tokens only (the box mirrors `Field`'s chrome; `Field` itself wraps a `TextInput`).
 */
export function QuotePickerField({ clientId, value, onChange }: QuotePickerFieldProps) {
  const t = useTheme();
  const c = t.colors;
  const [open, setOpen] = useState(false);
  const linked = value !== null;

  return (
    <View style={{ gap: m.field.gap }}>
      <Text style={{ fontFamily: fontFace('600'), fontSize: m.field.labelFontSize, color: c.textMuted }}>
        {QUOTE_PICKER.label}
      </Text>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={QUOTE_PICKER.open}
          accessibilityState={{ disabled: clientId === null }}
          disabled={clientId === null}
          onPress={() => setOpen(true)}
          style={{
            flex: 1,
            minHeight: t.touch.inputHeight,
            flexDirection: 'row',
            alignItems: 'center',
            gap: m.field.inputGap,
            paddingHorizontal: m.field.inputPaddingHorizontal,
            backgroundColor: c.surface,
            borderRadius: t.radii.md,
            // Mockup: a linked quote gets the primary-colored, slightly stronger border.
            borderWidth: linked ? t.borderWidth.strong : t.borderWidth.hairline,
            borderColor: linked ? c.primary : c.borderStrong,
            opacity: clientId === null ? 0.5 : 1,
          }}
        >
          {linked ? (
            <QuoteSummary quote={value} color={c.text} />
          ) : (
            <Text variant="body" numberOfLines={1} style={{ flex: 1, color: c.textMuted }}>
              {QUOTE_PICKER.placeholder}
            </Text>
          )}
          <Icon name="chevron" size={m.field.helperIconSize + 4} color="textMuted" />
        </Pressable>

        {linked ? (
          <IconButton icon="close" accessibilityLabel={QUOTE_PICKER.clear} onPress={() => onChange(null)} />
        ) : null}
      </View>

      {linked ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: m.field.helperGap }}>
          <Icon name="check" size={m.field.helperIconSize} color="primary" />
          <Text style={{ fontFamily: fontFace('600'), fontSize: m.field.helperFontSize, color: c.primary }}>
            {QUOTE_PICKER.hint}
          </Text>
        </View>
      ) : null}

      {open && clientId !== null ? (
        <QuotePickerModal
          clientId={clientId}
          onPick={(quote) => {
            onChange(quote);
            setOpen(false);
          }}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </View>
  );
}

/**
 * The chooser modal — only mounted while open with a client, so the quotes query fires on open, not on every
 * render. Reuses the shared loading / error(retry) / empty states and lists the client's quotes newest-first.
 */
function QuotePickerModal({
  clientId,
  onPick,
  onClose,
}: {
  clientId: string;
  onPick: (quote: Quote) => void;
  onClose: () => void;
}) {
  const t = useTheme();
  const quotes = useClientQuotes(clientId);

  return (
    <Modal visible title={QUOTE_PICKER.modalTitle} onClose={onClose}>
      {quotes.data === undefined ? (
        quotes.isError ? (
          <ErrorState title={QUOTE_PICKER.error} onRetry={() => void quotes.refetch?.()} />
        ) : (
          <LoadingState />
        )
      ) : quotes.data.length === 0 ? (
        <EmptyState title={QUOTE_PICKER.empty} />
      ) : (
        <View style={{ borderRadius: t.radii.md, overflow: 'hidden', backgroundColor: t.colors.surface }}>
          {quotes.data.map((quote, index) => (
            <Fragment key={quote.id}>
              {index > 0 ? (
                <View style={{ height: t.borderWidth.hairline, backgroundColor: t.colors.border }} />
              ) : null}
              <Row
                accessibilityLabel={quote.title}
                onPress={() => onPick(quote)}
                style={{ paddingHorizontal: t.spacing.md }}
              >
                <QuoteSummary quote={quote} color={t.colors.text} />
                <Num variant="headline" color="text" agorot={quote.finalPriceAgorot} />
              </Row>
            </Fragment>
          ))}
        </View>
      )}
    </Modal>
  );
}
