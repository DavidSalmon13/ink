# References for Tattoo API

## Related Specs

<!-- Populated by /shape-spec Step 4 (Pre-Flight Integrity Check). Extended, kept-separate, and dismissed overlaps all land here. Write _None._ when there were no overlaps. -->

- **[Related]** [../../../calendar-appointments/specs/2026-11-29-appointment-api/spec.md](../../../calendar-appointments/specs/2026-11-29-appointment-api/spec.md) — this spec adds tattoo auto-creation by calling into `AppointmentService.save`/`.delete`, the boundary that spec explicitly deferred ("Tattoo auto-creation is deferred to the completed-tattoos epic"). Kept separate because the sync logic lives in this spec's `tattoo` package; the appointment module keeps ownership of its files, gaining only a one-line call-out. No coverage-map conflict — no spec claims any tattoo path.

## Upstream Meeting

- None.

## Similar Implementations

### Appointment package (closest analog)

- **Location:** `apps/api/src/main/java/app/ink/api/appointment/` (`Appointment.java`,
  `AppointmentController.java`, `AppointmentService.java`, `AppointmentRepository.java`) and
  `apps/api/src/main/resources/db/migration/V9__appointment.sql`.
- **Relevance:** The tattoo resource mirrors it end to end — same synced-entity table shape,
  versioned CRUD, computed-not-stored flag, Bearer guard, and error envelope.
- **Key patterns:** `AppointmentService.save` uses `VersionedWrites.put(...)` with the
  create/same-as/set/view lambda shape; `view()` computes `passed` via `Appointment.isPassedAt(now)`
  — reuse this for the tattoo `done` computation. `requireLiveQuote` reads a cross-package entity via
  a native `EntityManager` query — reuse this pattern to read quote items during auto-creation.

### Quote package

- **Location:** `apps/api/src/main/java/app/ink/api/quote/` (`Quote.java`, `QuoteItem.java`,
  `QuoteService.java`).
- **Relevance:** Auto-creation iterates a quote's items; `QuoteItem` carries the `description`,
  `bodyPlacement`, and `sketchId` each auto-created tattoo is seeded from.
- **Key patterns:** `QuoteItem` is package-private to the quote package (read it via EntityManager,
  not a direct import); `sketchId` is nullable with no FK — the precedent `tattoo.quote_item_id` and
  `tattoo.sketch_id` follow.

### common/ building blocks

- **Location:** `apps/api/src/main/java/app/ink/api/common/` (`SyncedEntity.java`,
  `VersionedWrites.java`, `ApiException.java`, `GlobalExceptionHandler.java`).
- **Relevance:** `Tattoo` extends `SyncedEntity`; `TattooService` writes through `VersionedWrites`;
  errors flow through `GlobalExceptionHandler` using the shared envelope.

### Mobile API client

- **Location:** `apps/mobile/src/api/appointments.ts` (and `attachments.ts` for the later
  tattoo-photo slice).
- **Relevance:** `apps/mobile/src/api/tattoos.ts` follows the same typed-helpers-over-`ApiClient`
  shape (`save`/`get`/`listByClient`/`delete`).
