import * as Crypto from 'expo-crypto';
import { useState } from 'react';
import { View } from 'react-native';

import type { Appointment } from '@/api/appointments';
import type { Client } from '@/api/clients';
import { ClientPicker } from '@/features/clients';
import { formatIsraelTime, israelDayKey } from '@/features/calendar/calendarDates';
import { useTheme } from '@/theme';
import { Button, Field, Modal } from '@/ui';

import { agorotToShekels } from './price';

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

export interface AppointmentEditorModalProps {
  /** The appointment being edited; null = creating a new one. */
  appt: Appointment | null;
  /** The calendar's selected day — the create-mode date default (AC2). */
  day: Date;
  onClose: () => void;
}

/**
 * Create / edit an appointment (AC1) in the CalendarNewAppointment.html modal, minus the saved-quote row
 * (deferred to book-from-quote; recorded in the Changelog) and any status / cancel / delete / notes control
 * (cancel-postpone) (AC9). Mirrors `ClientFormModal`: all-local `useState`, one device UUID per open, the
 * edited appointment's `version` spread only when defined. Fields in mockup order: client (required), date +
 * start time, duration + price, description. Submit wiring lives in `onSave` (AC5–AC8).
 */
export function AppointmentEditorModal({ appt, day, onClose }: AppointmentEditorModalProps) {
  const t = useTheme();
  const [id] = useState(() => appt?.id ?? Crypto.randomUUID());
  const [client, setClient] = useState<Client | null>(null);
  const [values, setValues] = useState<Values>(() => valuesOf(appt, day));
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});

  void id;

  const set = (field: FieldName) => (text: string) => {
    setValues((v) => ({ ...v, [field]: text }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  };

  const onSave = () => {
    // Submit wiring (compose startAt, serialize price, save) is T10.
  };

  return (
    <Modal
      visible
      title={appt ? 'עריכת תור' : 'תור חדש'}
      onClose={onClose}
      footer={[
        <Button key="cancel" variant="secondary" block label="ביטול" onPress={onClose} />,
        <Button key="save" block label="שמירת תור" onPress={onSave} />,
      ]}
    >
      <ClientPicker value={client} onChange={setClient} />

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
