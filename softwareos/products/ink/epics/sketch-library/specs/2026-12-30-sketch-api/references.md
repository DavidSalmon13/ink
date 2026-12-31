# References for Sketch API

## Related Specs

<!-- Populated by /shape-spec Step 4 (Pre-Flight Integrity Check). Extended, kept-separate, and dismissed overlaps all land here. Write _None._ when there were no overlaps. -->

- **[Related]** [../../../completed-tattoos/specs/2026-12-10-tattoo-api/spec.md](../../../completed-tattoos/specs/2026-12-10-tattoo-api/spec.md) — this spec (a) reuses that spec's **completed** predicate to compute a sketch's `done` status, and (b) adds the `tattoo.sketch_id → sketch(id)` foreign key that spec deliberately left FK-less ("`sketch_id` is nullable with no FK until the Sketch epic adds the table"). Kept separate: `V12__sketch.sql` is a new migration owned by this spec and edits no tattoo files or migrations (migrations are append-only); the `done` join reads `tattoo` via `EntityManager`, not a direct import. No coverage-map conflict — no spec claims any `/sketches` path or the `sketch` package.
- **[Related]** [../../../calculator-quotes/specs/2026-11-25-save-quote/spec.md](../../../calculator-quotes/specs/2026-11-25-save-quote/spec.md) — this spec adds the `quote_item.sketch_id → sketch(id)` foreign key left FK-less under the same precedent. Same kept-separate rationale: the FK is added by this spec's new migration; no quote files or migrations are edited, and the quote-item sketch **picker** (writing `sketch_id`) remains the calculator-quotes epic's concern.

## Upstream Meeting

- None.

## Similar Implementations

### Tattoo package (closest analog)

- **Location:** `apps/api/src/main/java/app/ink/api/tattoo/` (`Tattoo.java`, `TattooController.java`,
  `TattooService.java`, `TattooRepository.java`) and
  `apps/api/src/main/resources/db/migration/V11__tattoo.sql`.
- **Relevance:** The sketch resource mirrors it end to end — same synced-entity table shape, versioned
  CRUD, computed-not-stored status, Bearer guard, and error envelope.
- **Key patterns:** `TattooService.save` uses `VersionedWrites.put(...)` with the
  create/same-as/set/view lambda shape; the list/`done` query encodes the **completed** predicate
  (appointment `scheduled` AND passed, or `completed_at` not null) — reuse this exact predicate for the
  sketch `done` EXISTS-join. `TattooService` reads a cross-package entity via `EntityManager` — reuse
  that to read `tattoo` from the sketch service.

### Client package

- **Location:** `apps/api/src/main/java/app/ink/api/client/` (`Client.java`, `ClientController.java`,
  `ClientService.java`).
- **Relevance:** `reserved_for_client_id` references a live client; the `?q=` title/tags search mirrors
  the existing client name/phone/Instagram search.
- **Key patterns:** case-insensitive partial-match search; live-client existence validation.

### common/ building blocks

- **Location:** `apps/api/src/main/java/app/ink/api/common/` (`SyncedEntity.java`,
  `VersionedWrites.java`, `ApiException.java`, `GlobalExceptionHandler.java`).
- **Relevance:** `Sketch` extends `SyncedEntity`; `SketchService` writes through `VersionedWrites`;
  errors flow through `GlobalExceptionHandler` using the shared envelope.

### Mobile API client

- **Location:** `apps/mobile/src/api/tattoos.ts`.
- **Relevance:** `apps/mobile/src/api/sketches.ts` follows the same typed-helpers-over-`ApiClient`
  shape (`save`/`get`/`list`/`delete`).

## Design

- [`design/pages/SketchLibrary.html`](../../../../../../../design/pages/SketchLibrary.html),
  [`design/pages/ClientMode.html`](../../../../../../../design/pages/ClientMode.html) — epic-level
  reference only. This spec ships no UI; the screens are the sketch-library / client-mode slices.
