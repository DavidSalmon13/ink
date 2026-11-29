# Calendar & Appointments — Tech Plan

> Epic: epic.md · Product: ../../mission.md

## Approach

Build the appointment surface on the patterns the clients and calculator-quotes epics already
established: a Flyway-migrated table and a Spring Boot REST resource following the api-conventions spec,
and Expo/TanStack-Query screens that copy the cited designs. The `Appointment` entity is already fully
specified in `data-model.md` (`clientId, quoteId?, startAt, durationMinutes, agreedPriceAgorot,
description, status(scheduled|cancelled), notes?`), so no data modelling is open — this is
implementation. "Completed" is strictly computed (`status = scheduled AND startAt + durationMinutes < now`
in Asia/Jerusalem) and never persisted. Booking reuses the saved-quote read path from calculator-quotes:
choosing a quote copies its description, price and duration into the editor, where they stay editable and
the original quote is untouched. `data-model.md` §Tattoo has an appointment auto-creating Tattoo rows on
save, but the `tattoo` table is owned by the completed-tattoos epic and doesn't exist yet, so that write
is **deferred to that epic** — this epic links to a quote (nullable, no cross-epic FK) and leaves the
tattoo surface alone.

## Architecture Impact

- **API (apps/api):** new `appointments` table via a Flyway migration (`V9__appointment.sql`) with a
  `scheduled|cancelled` status column. New `AppointmentController`/service/repository following
  api-conventions (synced-entity base, versioned writes, error envelope, Asia/Jerusalem timezone). No
  tattoo-creation side effect (completed-tattoos epic). The month-income query defined in `data-model.md`
  (Σ `agreedPrice` of passed, non-cancelled appointments, Israel time) is **deferred to My Data**; this
  epic only exposes client + date-range list queries.
- **Mobile (apps/mobile):** a calendar/agenda screen and a center-screen appointment modal, both reusing
  `src/ui` + tokens; TanStack Query hooks keyed by month and by client; a "קביעת תור" entry point added
  to the saved-quote surface in the client card (additive touch).
- **Shared:** Asia/Jerusalem is the only timezone for "has it passed" / month bucketing — reuse the
  existing time helper rather than introducing a second one.
- **Downstream contract:** the completed-tattoos/gallery and My Data epics consume this data — the former
  adds the `tattoo` table and its appointment-driven creation, the latter the month-income aggregation.
  Keep the appointment fields aligned with `data-model.md` so those epics build on a stable shape.

## Risks & Unknowns

- **Design references:** confirm `design/pages/` has the calendar view and the new/edit modal (and iPad
  variants); if a mockup is missing, record the deviation in the spec Changelog like prior specs did,
  rather than inventing layout.
- **Tattoo auto-creation ownership:** deferred to the completed-tattoos epic, which owns the `tattoo`
  table and the "create on appointment save/passed, hidden while future/cancelled, shown once passed"
  rule. appointment-api writes no tattoo rows; the `quote_id` link stays nullable-no-FK precedent-style.
  That epic must pin the row shape against `data-model.md` when it lands.
- **Timezone edge cases:** an appointment straddling midnight or DST must flip to "passed" at exactly
  `startAt + duration` in Asia/Jerusalem — cover with explicit tests.
- **Multi-session booking:** one quote → many appointments means the editor's quote link is many-to-one;
  ensure re-booking the same quote doesn't duplicate or clobber tattoo rows.
- **Propagation on cancel/postpone:** cancelling or moving an appointment must keep the linked tattoo and
  the month-income consistent in one transaction — define exactly what cancel does to an
  already-auto-created tattoo row.

## Candidate Specs

- `appointment-api` — `appointments` Flyway migration + versioned CRUD and client/date-range queries;
  computed "passed" in Asia/Jerusalem. Tattoo auto-creation is **deferred to the completed-tattoos
  epic** (it owns the `tattoo` table — nullable-no-FK precedent, like `quote_item.sketch_id`); the
  month-income query is **deferred to My Data**.
- `calendar-view` — mobile agenda/month screen listing scheduled and past appointments with Israel-time
  "passed" styling, loading/error/empty states; read-only over the API.
- `appointment-editor` — center-screen new/edit modal: client pick, date/time, duration, agreed price,
  description, notes → create/update via the API.
- `book-from-quote` — pre-fill the editor from a saved quote (description/price/duration copied, editable,
  original quote untouched) with a "קביעת תור" entry point; supports booking one quote as several sessions.
- `cancel-postpone` — cancel (status→cancelled) and postpone (edit startAt), propagating to the linked
  tattoo row and the computed income in one transaction.
