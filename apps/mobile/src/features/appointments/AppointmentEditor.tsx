import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

import type { Appointment } from '@/api/appointments';
import type { Client } from '@/api/clients';
import type { Quote } from '@/api/quotes';

import { AppointmentEditorModal } from './AppointmentEditorModal';

/** A saved quote + its client to pre-fill a new appointment from (book-from-quote entry point, AC6). */
export interface QuoteBooking {
  quote: Quote;
  client: Client;
}

/** What the editor is open on: a fresh appointment defaulted to `day` (AC2, optionally from a quote), or `appt` (AC3). */
type EditorTarget = { appt: Appointment | null; day: Date; prefill?: QuoteBooking };

interface AppointmentEditorValue {
  /** Open the editor in create mode, defaulting the date to `day` (AC2); `prefill` books from a saved quote (AC6). */
  openCreate: (day: Date, prefill?: QuoteBooking) => void;
  /** Open the editor in edit mode, prefilled from `appt` with its `version` (AC3). */
  openEdit: (appt: Appointment) => void;
}

const AppointmentEditorContext = createContext<AppointmentEditorValue | null>(null);

/** The create/edit openers, available to anything under {@link AppointmentEditorProvider}. */
export function useAppointmentEditor(): AppointmentEditorValue {
  const value = useContext(AppointmentEditorContext);
  if (value === null) throw new Error('useAppointmentEditor must be used inside <AppointmentEditorProvider>');
  return value;
}

/**
 * Hosts a single {@link AppointmentEditorModal} and exposes create/edit openers via {@link useAppointmentEditor},
 * mirroring `features/quotes/QuoteSave.tsx`'s provider. The calendar's "תור חדש" buttons and appointment blocks
 * call the openers without prop-drilling through the day/week trees. Each open bumps a key so the modal's
 * all-local state resets (fresh id/version, cleared fields), matching its "keyed fresh per open" contract.
 */
export function AppointmentEditorProvider({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<EditorTarget | null>(null);
  const [openCount, setOpenCount] = useState(0);

  const value = useMemo<AppointmentEditorValue>(
    () => ({
      openCreate: (day, prefill) => {
        setTarget({ appt: null, day, prefill });
        setOpenCount((n) => n + 1);
      },
      openEdit: (appt) => {
        setTarget({ appt, day: new Date() });
        setOpenCount((n) => n + 1);
      },
    }),
    [],
  );

  return (
    <AppointmentEditorContext.Provider value={value}>
      {children}
      {target ? (
        <AppointmentEditorModal
          key={openCount}
          appt={target.appt}
          day={target.day}
          prefillQuote={target.prefill?.quote ?? null}
          prefillClient={target.prefill?.client ?? null}
          onClose={() => setTarget(null)}
        />
      ) : null}
    </AppointmentEditorContext.Provider>
  );
}
