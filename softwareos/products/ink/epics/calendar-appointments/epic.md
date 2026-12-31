# Calendar & Appointments

> Product: ../../mission.md
> Status: in-progress
> Created: 2026-11-29 · Roles planned: PM, Tech

## Summary

Aya schedules and manages appointments: a calendar/agenda view of what's booked, a center-screen
new/edit modal, booking from a saved quote (description, price and duration pre-filled then editable),
and cancel/postpone. "Completed" is never stored — it's computed from `startAt + duration < now` in
Asia/Jerusalem. Saving an appointment auto-creates the Tattoo records that the completed-tattoos and
My Data epics later read, so every linked record (tattoo, client card, monthly income) stays consistent.

## Documents

- [Product brief](product-brief.md)
- [Tech plan](tech-plan.md)

## Specs

| Spec | Status | Branch |
|---|---|---|
| [2026-11-29-appointment-api](specs/2026-11-29-appointment-api/spec.md) | done | feat/calendar-appointments/appointment-api · [#91](https://github.com/DavidSalmon13/ink/pull/91) |
| [2026-11-30-calendar-view](specs/2026-11-30-calendar-view/spec.md) | done | feat/calendar-appointments/calendar-view · [#92](https://github.com/DavidSalmon13/ink/pull/92) |
| [2026-12-01-appointment-editor](specs/2026-12-01-appointment-editor/spec.md) | done | feat/calendar-appointments/appointment-editor · [#101](https://github.com/DavidSalmon13/ink/pull/101) |
| [2026-12-03-book-from-quote](specs/2026-12-03-book-from-quote/spec.md) | done | feat/calendar-appointments/book-from-quote · [#102](https://github.com/DavidSalmon13/ink/pull/102) |
| [2026-12-31-home-upcoming](specs/2026-12-31-home-upcoming/spec.md) | in-progress | feat/calendar-appointments/home-upcoming · [#113](https://github.com/DavidSalmon13/ink/pull/113) |
