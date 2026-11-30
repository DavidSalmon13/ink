# References for Appointment API

## Related Specs

<!-- Populated by /shape-spec Step 4 (Pre-Flight Integrity Check). -->

_None._ No existing spec owns `/appointments` or `app/ink/api/appointment/**` — the only specs that
own API surface are under foundation, clients and calculator-quotes, none of which touch appointments.

## Upstream Meeting

- None.

## Similar Implementations

### Quote resource (the direct template)

- **Location:** `apps/api/src/main/java/app/ink/api/quote/` (`QuoteController.java`, `QuoteService.java`,
  `QuoteRepository.java`, `Quote.java`, `QuoteItem.java`); migration
  `apps/api/src/main/resources/db/migration/V7__quote.sql`; mobile `apps/mobile/src/api/quotes.ts`.
- **Relevance:** Same shape as appointment — a synced entity linked to a client, written through
  `VersionedWrites`, read live-only, soft-deleted, with a mobile API helper layer.
- **Key patterns to borrow:** `PUT /{id}` create-or-update + `GET /{id}` + `GET ?clientId=` + `DELETE`
  controller layout; the `save(...)` call into `VersionedWrites.put(Entity.class, id, version, in, create,
  sameAs, set, view)`; a Bean-Validation `*Input` record DTO; `findLiveByClientId` repository reads;
  server-computed view fields (quote computes prices; appointment computes `passed`).

### Shared backend primitives (`common/`)

- **Location:** `apps/api/src/main/java/app/ink/api/common/` — `SyncedEntity.java`, `VersionedWrites.java`,
  `ApiError.java`, `ApiException.java`, `GlobalExceptionHandler.java`.
- **Relevance:** The appointment entity extends `SyncedEntity`; writes go through `VersionedWrites`;
  errors surface through `ApiError` + `GlobalExceptionHandler` — nothing new is introduced.

### api-conventions spec (the conventions source)

- **Location:** `softwareos/products/ink/epics/foundation/specs/2026-11-17-api-conventions/spec.md`.
- **Relevance:** Defines the synced-entity base, the versioned-write/idempotency/optimistic-locking
  rules, the error-code set, and the Bearer-auth requirement that AC2–AC7 reuse verbatim.

### Timezone / "has it passed"

- **Location:** `Settings.timezone` (`Asia/Jerusalem`, seeded in `V3__settings.sql`); data-model rule
  in `softwareos/products/ink/data-model.md` (Appointment: "Completed is computed … never stored").
- **Relevance:** `passed` must be evaluated in Asia/Jerusalem; reuse the existing time handling rather
  than introducing a second timezone source.
