import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

import type { Appointment } from '@/api/appointments';

import { AppointmentEditorModal } from './AppointmentEditorModal';

/** What the editor is open on: a fresh appointment defaulted to `day` (AC2), or an existing `appt` (AC3). */
type EditorTarget = { appt: Appointment | null; day: Date };

interface AppointmentEditorValue {
  /** Open the editor in create mode, defaulting the date to `day` (AC2). */
  openCreate: (day: Date) => void;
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
      openCreate: (day) => {
        setTarget({ appt: null, day });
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
          onClose={() => setTarget(null)}
        />
      ) : null}
    </AppointmentEditorContext.Provider>
  );
}
