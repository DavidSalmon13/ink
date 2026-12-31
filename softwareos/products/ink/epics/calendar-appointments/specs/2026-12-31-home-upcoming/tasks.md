# Tasks — Home Upcoming Appointments

> Epic: calendar-appointments
> Spec: 2026-12-31-home-upcoming
> Branch: feat/calendar-appointments/home-upcoming
> PR: https://github.com/DavidSalmon13/ink/pull/113

## Documentation

- [x] T0 Save spec documentation (spec.md, tasks.md, standards.md, references.md) + update epic.md Specs table + specs.index.yml

## Home upcoming list

- [x] T1 Add `src/features/home/useUpcomingAppointments.ts` — `useQuery` (key `['appointments','upcoming']`) over `listAppointmentsByRange(api, dayRange(now).from, now+1yr)`; `select` filters `status==='scheduled' && !passed`, sorts by `startAt` asc, caps to 3; pair with `useClientNames()` (AC1, AC3)
- [x] T2 Add `src/features/home/UpcomingAppointments.tsx` (+ `index.ts` barrel) — rows per `design/pages/Home.html` (time + duration `Num`, accent bar, name + description, chevron → `/calendar`), inline duration "N דק׳", "אין תורים קרובים" empty state; tokens/`src/ui` only (AC2, AC4, AC6)
- [x] T3 Edit `apps/mobile/app/(tabs)/index.tsx` — render `<UpcomingAppointments />` through the section slot, removing the hardcoded empty state; header/"עוד"/nav unchanged (AC5) — app-shell related touch (noted in references.md, not claimed in Covers)

## Verification

- [x] T4 Add `apps/mobile/__tests__/home-upcoming.test.tsx` — selector (filter scheduled & !passed, sort asc, cap 3; excludes passed/cancelled) + render (rows with name + description, empty state, client-name join + fallback) — AC1–AC4; 5/5 green, typecheck + lint clean
- [x] T5 Run QA against acceptance criteria (qa skill) — PASS WITH NOTES (setup); qa-report.md written. AC6 fidelity by inspection (no iOS simulator on host)
