import * as Crypto from 'expo-crypto';
import { useState } from 'react';

import { ApiError } from '@/api/client';
import type { Tattoo, TattooInput } from '@/api/tattoos';
import { composeIsraelStartAt } from '@/features/calendar/calendarDates';
import { Button, Field, Modal } from '@/ui';

import { conflictCurrent, useSaveTattoo } from './useSaveTattoo';

type FieldName = 'description' | 'completedAt' | 'bodyPlacement' | 'actualMinutes';
type Values = Record<FieldName, string>;

/** Inline Hebrew messages for both local and server `validation_failed` fields (AC4, AC5). */
const FIELD_ERRORS: Record<FieldName, string> = {
  description: 'יש להזין תיאור, עד 200 תווים',
  completedAt: 'תאריך לא תקין (יום.חודש.שנה)',
  bodyPlacement: 'עד 200 תווים',
  actualMinutes: 'משך לא תקין, בדקות',
};

/** "dd.mm.yyyy" → its numeric parts, or null when it isn't three dot-separated numbers (range-checked on save). */
function parseDate(text: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(text.trim());
  if (!match) return null;
  return { day: Number(match[1]), month: Number(match[2]), year: Number(match[3]) };
}

function valuesOf(tattoo: Tattoo | null): Values {
  return {
    description: tattoo?.description ?? '',
    completedAt: '',
    bodyPlacement: tattoo?.bodyPlacement ?? '',
    actualMinutes: tattoo?.actualMinutes != null ? String(tattoo.actualMinutes) : '',
  };
}

const orNull = (s: string) => (s.trim() ? s.trim() : null);

export interface TattooFormModalProps {
  /** The client this manual tattoo belongs to. */
  clientId: string;
  onClose: () => void;
  /** Called with the saved tattoo after a successful save (before `onClose`). */
  onSaved?: (tattoo: Tattoo) => void;
}

/**
 * Add a manual historical tattoo (tattoos-tab AC4) in the `ClientFormModal` pattern: one device UUID minted per
 * open, required `description` + `completedAt` (a `dd.mm.yyyy` date composed at Israel noon), optional
 * `bodyPlacement` + `actualMinutes`. Server `validation_failed` maps to inline Hebrew field messages and a
 * `version_conflict` reseeds the form (AC5); the hook shows the conflict / offline / failure toasts. No mockup —
 * built from `Modal` + `Field` only (recorded deviation).
 */
export function TattooFormModal({ clientId, onClose, onSaved }: TattooFormModalProps) {
  const [id] = useState(() => Crypto.randomUUID());
  const [version, setVersion] = useState<number | undefined>(undefined);
  const [values, setValues] = useState<Values>(() => valuesOf(null));
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const save = useSaveTattoo();

  const set = (field: FieldName) => (text: string) => {
    setValues((v) => ({ ...v, [field]: text }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  };

  const onSave = async () => {
    const next: Partial<Record<FieldName, string>> = {};

    const description = values.description.trim();
    if (description === '' || description.length > 200) next.description = FIELD_ERRORS.description;

    if (values.bodyPlacement.trim().length > 200) next.bodyPlacement = FIELD_ERRORS.bodyPlacement;

    let actualMinutes: number | null = null;
    if (values.actualMinutes.trim() !== '') {
      const minutes = Number(values.actualMinutes.trim());
      if (!Number.isInteger(minutes) || minutes <= 0) next.actualMinutes = FIELD_ERRORS.actualMinutes;
      else actualMinutes = minutes;
    }

    let completedAt: string | undefined;
    const dateParts = parseDate(values.completedAt);
    if (!dateParts) {
      next.completedAt = FIELD_ERRORS.completedAt;
    } else {
      // A manual tattoo is dated by day only; compose it at Israel noon for a stable within-day instant.
      const composed = composeIsraelStartAt(dateParts.year, dateParts.month, dateParts.day, 12, 0);
      if (composed.ok) completedAt = composed.iso;
      else next.completedAt = FIELD_ERRORS.completedAt;
    }

    if (Object.keys(next).length > 0 || completedAt === undefined) {
      setErrors(next);
      return;
    }

    const input: TattooInput = {
      clientId,
      description,
      bodyPlacement: orNull(values.bodyPlacement),
      actualMinutes,
      completedAt,
      ...(version === undefined ? {} : { version }),
    };

    try {
      const saved = await save.mutateAsync({ id, input });
      onSaved?.(saved);
      onClose();
    } catch (error) {
      // The hook already toasted the conflict / offline / failure; here the form reacts.
      const current = conflictCurrent(error);
      if (current) {
        setValues(valuesOf(current));
        setVersion(current.version);
        setErrors({});
        return;
      }
      if (error instanceof ApiError && error.code === 'validation_failed') {
        const fields = (error.details?.fields ?? {}) as Record<string, unknown>;
        const nextErrors: Partial<Record<FieldName, string>> = {};
        for (const field of Object.keys(FIELD_ERRORS) as FieldName[]) {
          if (field in fields) nextErrors[field] = FIELD_ERRORS[field];
        }
        setErrors(nextErrors);
      }
    }
  };

  return (
    <Modal
      visible
      title="קעקוע חדש"
      onClose={onClose}
      footer={[
        <Button key="cancel" variant="secondary" block label="ביטול" onPress={onClose} />,
        <Button
          key="save"
          block
          label="שמירה"
          loading={save.isPending}
          disabled={!values.description.trim() || !values.completedAt.trim()}
          onPress={() => void onSave()}
        />,
      ]}
    >
      <Field
        label="תיאור"
        value={values.description}
        onChangeText={set('description')}
        error={errors.description}
        maxLength={200}
      />
      <Field
        label="תאריך"
        value={values.completedAt}
        onChangeText={set('completedAt')}
        error={errors.completedAt}
        placeholder="יום.חודש.שנה"
        keyboardType="number-pad"
        ltr
      />
      <Field
        label="מיקום בגוף"
        value={values.bodyPlacement}
        onChangeText={set('bodyPlacement')}
        error={errors.bodyPlacement}
        maxLength={200}
      />
      <Field
        label="משך בפועל"
        value={values.actualMinutes}
        onChangeText={set('actualMinutes')}
        error={errors.actualMinutes}
        unit="דק׳"
        keyboardType="number-pad"
        ltr
      />
    </Modal>
  );
}
