import * as Crypto from 'expo-crypto';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import type { Appointment, AppointmentInput } from '@/api/appointments';
import { ApiError } from '@/api/client';
import type { Client } from '@/api/clients';
import type { Quote } from '@/api/quotes';
import { ClientPicker } from '@/features/clients';
import { composeIsraelStartAt, formatIsraelTime, israelDayKey } from '@/features/calendar/calendarDates';
// Leaf import (not the '@/features/quotes' barrel) to avoid a cross-feature cycle, as in QuotePickerField.
import { useQuote } from '@/features/quotes/useClientQuotes';
import { useTheme } from '@/theme';
import { Button, Field, Modal } from '@/ui';

import { agorotToShekels, shekelsToAgorot } from './price';
import { prefillFromQuote } from './prefillFromQuote';
import { QuotePickerField } from './QuotePickerField';
import { useSaveAppointment } from './useSaveAppointment';

/** Inline Hebrew messages for the editor's own field validation (AC5, AC6); the keys double as the field map. */
export const EDITOR_ERRORS = {
  date: 'תאריך לא תקין (יום.חודש.שנה)',
  time: 'שעה לא תקינה (שעה:דקות)',
  duration: 'משך לא תקין, בדקות',
  price: 'מחיר לא תקין',
  description: 'יש להזין תיאור, עד 200 תווים',
} as const;

type FieldName = keyof typeof EDITOR_ERRORS;

interface Values {
  date: string;
  time: string;
  duration: string;
  price: string;
  description: string;
}

/** An ISO instant → the "dd.mm.yyyy" the date field shows, in Israel time. */
function dateFieldFromIso(iso: string): string {
  const [year, month, day] = israelDayKey(iso).split('-');
  return `${day}.${month}.${year}`;
}

/** "dd.mm.yyyy" → its numeric parts, or null when it isn't three dot-separated numbers (range-checked later). */
function parseDate(text: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(text.trim());
  if (!match) return null;
  return { day: Number(match[1]), month: Number(match[2]), year: Number(match[3]) };
}

/** "HH:MM" → its numeric parts within a 24-hour clock, or null. */
function parseTime(text: string): { hour: number; minute: number } | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(text.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return { hour, minute };
}

/** The server's `validation_failed` field names → the editor's field keys (AC7). */
const SERVER_FIELD_MAP: Record<string, FieldName> = {
  startAt: 'date',
  durationMinutes: 'duration',
  agreedPriceAgorot: 'price',
  description: 'description',
};

/** Prefill: an edited appointment's fields, or just the selected day's date for a fresh one (AC2, AC3). */
function valuesOf(appt: Appointment | null, day: Date): Values {
  if (!appt) {
    return { date: dateFieldFromIso(day.toISOString()), time: '', duration: '', price: '', description: '' };
  }
  return {
    date: dateFieldFromIso(appt.startAt),
    time: formatIsraelTime(appt.startAt),
    duration: String(appt.durationMinutes),
    price: agorotToShekels(appt.agreedPriceAgorot),
    description: appt.description,
  };
}

/** The create-mode fields, with a pre-filling quote (book-from-quote AC3) overriding description/duration/price. */
function initialValues(appt: Appointment | null, day: Date, prefillQuote: Quote | null | undefined): Values {
  const base = valuesOf(appt, day);
  if (!prefillQuote) return base;
  const pf = prefillFromQuote(prefillQuote);
  return { ...base, description: pf.description, duration: pf.duration, price: pf.price };
}

/**
 * Edit mode: resolve an already-linked quote by id so the picker shows it linked (book-from-quote AC5). Rendered
 * only when there's a `quoteId` still to resolve, so no quotes query fires for a fresh or walk-in appointment.
 */
function LinkedQuoteLoader({ quoteId, onLoaded }: { quoteId: string; onLoaded: (quote: Quote) => void }) {
  const quote = useQuote(quoteId);
  useEffect(() => {
    if (quote.data) onLoaded(quote.data);
  }, [quote.data, onLoaded]);
  return null;
}

export interface AppointmentEditorModalProps {
  /** The appointment being edited; null = creating a new one. */
  appt: Appointment | null;
  /** The calendar's selected day — the create-mode date default (AC2). */
  day: Date;
  /** A saved quote to pre-fill a new appointment from (book-from-quote entry point, AC6); create mode only. */
  prefillQuote?: Quote | null;
  /** The quote's client, preselected alongside {@link prefillQuote} so the booking skips the client search. */
  prefillClient?: Client | null;
  onClose: () => void;
}

/**
 * Create / edit an appointment (AC1) in the CalendarNewAppointment.html modal — including the optional
 * saved-quote row (book-from-quote), minus any status / cancel / delete / notes control (cancel-postpone)
 * (AC9). Mirrors `ClientFormModal`: all-local `useState`, one device UUID per open, the edited appointment's
 * `version` spread only when defined. Fields in mockup order: client (required), saved quote (optional), date +
 * start time, duration + price, description. Submit wiring lives in `onSave` (AC5–AC8).
 */
export function AppointmentEditorModal({ appt, day, prefillQuote, prefillClient, onClose }: AppointmentEditorModalProps) {
  const t = useTheme();
  const [id] = useState(() => appt?.id ?? Crypto.randomUUID());
  const [version, setVersion] = useState<number | undefined>(appt?.version);
  const [client, setClient] = useState<Client | null>(prefillClient ?? null);
  const [values, setValues] = useState<Values>(() => initialValues(appt, day, prefillQuote));
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  // The linked quote (book-from-quote): the object drives the picker's summary; `quoteId` is what save sends.
  // `quoteId` outlives the object so an edited appointment keeps its link even before the object resolves.
  const [linkedQuote, setLinkedQuote] = useState<Quote | null>(prefillQuote ?? null);
  const [quoteId, setQuoteId] = useState<string | null>(prefillQuote?.id ?? appt?.quoteId ?? null);
  // True once Aya clears the link, so the edit-mode loader never re-resolves the quote she just removed.
  const [cleared, setCleared] = useState(false);
  const save = useSaveAppointment();

  const set = (field: FieldName) => (text: string) => {
    setValues((v) => ({ ...v, [field]: text }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  };

  // Picking a quote links it and pre-fills description/duration/price (still editable, AC3/AC4); clearing drops
  // the link (quoteId → null) but keeps the entered fields (AC5).
  const onPickQuote = (quote: Quote | null) => {
    setLinkedQuote(quote);
    setQuoteId(quote?.id ?? null);
    if (quote === null) {
      setCleared(true);
      return;
    }
    const pf = prefillFromQuote(quote);
    setValues((v) => ({ ...v, description: pf.description, duration: pf.duration, price: pf.price }));
    setErrors((e) => ({ ...e, description: undefined, duration: undefined, price: undefined }));
  };

  // The required fields are filled in (presence gate for the save button, AC8); their validity is checked on
  // submit so an invalid-but-filled field (e.g. a bad date) still shows its inline error.
  const canSave =
    client !== null &&
    values.date.trim() !== '' &&
    values.time.trim() !== '' &&
    values.duration.trim() !== '' &&
    values.price.trim() !== '' &&
    values.description.trim() !== '';

  const onSave = async () => {
    if (!client) return;
    const next: Partial<Record<FieldName, string>> = {};

    const dateParts = parseDate(values.date);
    const timeParts = parseTime(values.time);
    if (!dateParts) next.date = EDITOR_ERRORS.date;
    if (!timeParts) next.time = EDITOR_ERRORS.time;
    let startAt: string | undefined;
    if (dateParts && timeParts) {
      const composed = composeIsraelStartAt(
        dateParts.year,
        dateParts.month,
        dateParts.day,
        timeParts.hour,
        timeParts.minute,
      );
      if (composed.ok) startAt = composed.iso;
      else next.date = EDITOR_ERRORS.date;
    }

    const durationMinutes = Number(values.duration.trim());
    if (!Number.isInteger(durationMinutes) || durationMinutes <= 0) next.duration = EDITOR_ERRORS.duration;

    const agreedPriceAgorot = shekelsToAgorot(values.price);
    if (agreedPriceAgorot === null) next.price = EDITOR_ERRORS.price;

    const description = values.description.trim();
    if (description === '' || description.length > 200) next.description = EDITOR_ERRORS.description;

    if (Object.keys(next).length > 0 || startAt === undefined || agreedPriceAgorot === null) {
      setErrors(next);
      return;
    }

    const input: AppointmentInput = {
      clientId: client.id,
      quoteId,
      startAt,
      durationMinutes,
      agreedPriceAgorot,
      description,
      ...(version === undefined ? {} : { version }),
    };

    try {
      await save.mutateAsync({ id, input });
      onClose();
    } catch (error) {
      // The hook already toasted (conflict / offline / failure); here the form reacts.
      if (error instanceof ApiError && error.code === 'version_conflict') {
        const current = error.details?.current;
        if (current && typeof current === 'object') {
          const appointment = current as Appointment;
          setValues(valuesOf(appointment, day));
          setVersion(appointment.version);
          // Re-sync the link to the server's record and let the loader re-resolve it for display.
          setQuoteId(appointment.quoteId);
          setLinkedQuote(null);
          setCleared(false);
          setErrors({});
        }
        return;
      }
      if (error instanceof ApiError && error.code === 'validation_failed') {
        const fields = (error.details?.fields ?? {}) as Record<string, unknown>;
        const mapped: Partial<Record<FieldName, string>> = {};
        for (const [serverField, key] of Object.entries(SERVER_FIELD_MAP)) {
          if (serverField in fields) mapped[key] = EDITOR_ERRORS[key];
        }
        setErrors(mapped);
      }
    }
  };

  return (
    <Modal
      visible
      title={appt ? 'עריכת תור' : 'תור חדש'}
      onClose={onClose}
      footer={[
        <Button key="cancel" variant="secondary" block label="ביטול" onPress={onClose} />,
        <Button
          key="save"
          block
          label="שמירת תור"
          loading={save.isPending}
          disabled={!canSave}
          onPress={() => void onSave()}
        />,
      ]}
    >
      <ClientPicker value={client} onChange={setClient} />

      <QuotePickerField clientId={client?.id ?? null} value={linkedQuote} onChange={onPickQuote} />

      {appt?.quoteId && !linkedQuote && !cleared ? (
        <LinkedQuoteLoader quoteId={appt.quoteId} onLoaded={setLinkedQuote} />
      ) : null}

      <View style={{ flexDirection: 'row', gap: t.spacing.sm }}>
        <Field style={{ flex: 1 }} label="תאריך" value={values.date} onChangeText={set('date')} error={errors.date} ltr />
        <Field
          style={{ flex: 1 }}
          label="שעת התחלה"
          value={values.time}
          onChangeText={set('time')}
          error={errors.time}
          ltr
        />
      </View>

      <View style={{ flexDirection: 'row', gap: t.spacing.sm }}>
        <Field
          style={{ flex: 1 }}
          label="משך"
          value={values.duration}
          onChangeText={set('duration')}
          error={errors.duration}
          unit="דק׳"
          keyboardType="number-pad"
          ltr
        />
        <Field
          style={{ flex: 1 }}
          label="מחיר מוסכם"
          value={values.price}
          onChangeText={set('price')}
          error={errors.price}
          unit="₪"
          keyboardType="number-pad"
          ltr
        />
      </View>

      <Field
        label="תיאור קעקוע"
        value={values.description}
        onChangeText={set('description')}
        error={errors.description}
        multiline
      />
    </Modal>
  );
}
