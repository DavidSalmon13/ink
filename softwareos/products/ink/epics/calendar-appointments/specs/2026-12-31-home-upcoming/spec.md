# Home Upcoming Appointments

> Epic: ../../epic.md
> Status: in-progress
> Branch: feat/calendar-appointments/home-upcoming
> Covers: apps/mobile/src/features/home/**

## Overview

The Home screen's "התורים הקרובים · היום" section has been a hardcoded empty state since `foundation/app-shell`
built it (AC10) and deliberately deferred the live data: *"Live 'next appointments' data on Home (Calendar
epic) — app-shell shows the empty state only"* (`app-shell/spec.md`). The Calendar & Appointments epic then
shipped the full appointment stack (appointment-api, calendar-view, appointment-editor, book-from-quote), but
no spec ever wired that section to appointment data — so a saved appointment appears in the calendar yet never
on Home. This spec closes that gap.

It lists the **three soonest upcoming appointments** on Home — the next not-yet-passed scheduled visits, across
any future day, earliest first — following `design/pages/Home.html`. It is mobile-only: it reuses the existing
appointment range API (`listAppointmentsByRange`), the Asia/Jerusalem date helpers and the server-computed
`passed` flag from the Calendar epic, and the client-name join from `calendar-view`. No backend change.

The new UI lives in a new `apps/mobile/src/features/home/**` module; `app/(tabs)/index.tsx` (owned by
`app-shell`) renders it through the existing section slot — one additive edit, recorded as a related-spec touch,
exactly as `save-quote` mounted its save block into `CalculatorScreen`. app-shell keeps ownership of the Home
shell; this spec owns only the upcoming-appointments module.

## Goals & User Stories

- As Aya, when I open the app I see my next few appointments on the Home screen — the soonest first — so I know
  what's coming without opening the calendar.
- As Aya, an appointment I just booked shows up on Home straight away (not only in the calendar).
- As Aya, tapping an upcoming appointment takes me to the calendar to see it in context.
- As Aya, the Home screen shows no prices — it is a glance at my schedule, not my income (CLAUDE.md).

## Acceptance Criteria

1. AC1: A `apps/mobile/src/features/home/` module exposes a hook returning the **next three upcoming
   appointments** — live (non-deleted), `status === 'scheduled'`, `passed === false` — ordered by `startAt`
   ascending, across any future day. Source: `listAppointmentsByRange(api, from, to)` with `from` = the start of
   the current Asia/Jerusalem day (`dayRange(now).from`) and a far `to` horizon (now + 1 year); the filter,
   sort, and cap-to-three happen on the device. "passed" is read from the server flag, never recomputed.
2. AC2: The Home "התורים הקרובים · היום" section renders those appointments per `design/pages/Home.html`: each
   row shows the start time (`formatIsraelTime`, in an isolated LTR `Num`) and the duration ("N דק׳"), a primary
   accent bar, the client **name** and the appointment **description**, and an end-pointing chevron. Tapping a
   row navigates to `/calendar`. Rows are ordered soonest-first and never exceed three.
3. AC3: The client name is joined on-device via `useClientNames()` (the shared Clients cache); a missing or
   still-loading name falls back to a neutral placeholder and never blocks the list. No money appears anywhere
   on Home.
4. AC4: When there are no upcoming appointments the section shows the empty state "אין תורים קרובים" with a
   "תור חדש" action routing to `/calendar` (replacing app-shell's placeholder "אין תורים היום"). The loading
   phase shows no error and resolves into either the list or the empty state.
5. AC5: `app/(tabs)/index.tsx` renders the new component through the existing section slot — the only change to
   that app-shell file. The header (date + "AYA INK"), the section title + "הכול" action, the "עוד" grid, and
   the navigation are unchanged.
6. AC6: Fidelity + rules — only `src/ui` components and theme tokens, logical start/end, isolated LTR number
   runs, light and dark support, matching `Home.html`'s upcoming block on iPhone (no `Home.ipad.html`, so the
   iPad pane reuses the iPhone composition — same deviation prior Home/calendar specs recorded). Automated tests
   and QA pass.

## Technical Approach

- **`src/features/home/useUpcomingAppointments.ts`** — a TanStack `useQuery` under its own key
  (`['appointments', 'upcoming']`) calling `listAppointmentsByRange(api, dayRange(new Date()).from,
  nowPlusOneYearIso)`. A `select` filters `status === 'scheduled' && !passed`, sorts by `startAt` ascending, and
  slices to three. Pairs with `useClientNames()` (from `features/calendar/useCalendar`) for the name map. This
  mirrors `useWeekAppointments` but with a forward range and a device-side cap.
- **`src/features/home/UpcomingAppointments.tsx`** — the `Card` + rows view matching `Home.html`: a 56-wide
  time/duration stack (`Num` for both), a 3px primary accent bar (token color), the name (`t-headline`) and
  description (muted) stack, and an end chevron (`Icon`). `EmptyState` ("אין תורים קרובים" + "תור חדש" →
  `/calendar`) when the list is empty. Each row `onPress` → `router.navigate('/calendar')`. A small local
  `formatDurationMinutes(n)` → "N דק׳" helper (none exists today; keep it with the component).
- **`app/(tabs)/index.tsx`** — replace the hardcoded `SectionHeader` + `EmptyState` block with
  `<UpcomingAppointments />`, keeping the section's "הכול" action header. Recorded as a related-spec touch to
  `app-shell` (not claimed in `> Covers:`).
- **No backend change** — the existing `/appointments?from=&to=` endpoint is sufficient; the 1-year horizon is a
  deliberate, documented bound (see Out of Scope).

## Out of Scope

- Any backend change. A dedicated server-side "upcoming"/`limit` query (robust past the 1-year horizon) is a
  possible future follow-up on `appointment-api`, not this spec.
- Rescheduling, editing, or cancelling an appointment from Home — a row taps through to the calendar.
- "Today"-specific navigation, a date header, or a full agenda on Home (that is the calendar).
- The "עוד" grid, the Home header, and tab navigation (owned by `app-shell`) — untouched beyond the slot render.
- Client mode, sketches, money/income — unaffected.

## Standards Applied

- [frontend/design-fidelity](../../../../../../standards/frontend/design-fidelity.md) — the section copies the
  "התורים הקרובים · היום" block of `design/pages/Home.html`; tokens only; logical start/end; isolated LTR
  number/time runs; light + dark; the no-`Home.ipad.html` gap is reused, not reinvented.
- [global/git-workflow](../../../../../../standards/global/git-workflow.md) — branch
  `feat/calendar-appointments/home-upcoming`, conventional commits scoped `calendar-appointments`, PR via the pr skill.

## Changelog

| Date | Author | Type | Change | Ref |
|---|---|---|---|---|
| 2026-12-31 | David Schwartzman | created | Initial shaping (role: Both, mode: setup, test mode: after). Wires the Home "התורים הקרובים" section to the next 3 upcoming scheduled appointments (any day, soonest first) via the existing range API + Asia/Jerusalem helpers; new `features/home` module, additive `index.tsx` slot (app-shell touch). Surfaced by a /hotfix that found the section was unbuilt scope deferred by app-shell and never picked up by the Calendar epic. | — |
