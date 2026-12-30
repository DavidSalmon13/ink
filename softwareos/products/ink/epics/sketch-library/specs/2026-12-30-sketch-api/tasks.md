# Tasks — Sketch API

> Epic: sketch-library
> Spec: 2026-12-30-sketch-api
> Branch: feat/sketch-library/sketch-api

## Schema & entity

- [ ] T1 Add `V12__sketch.sql` migration — `sketch` table on the synced-entity base with the columns, FKs, the `status` check, and the reserved↔client check from AC1; indexes on `status` and `reserved_for_client_id`
- [ ] T2 In the same migration, null any orphan `tattoo.sketch_id` / `quote_item.sketch_id`, then add the deferred FKs to `sketch(id)` (`on delete set null`) (AC1)
- [ ] T3 Add `sketch/Sketch.java` extending `common/SyncedEntity` with `sameAs`/`set` mirroring `Tattoo.java`

## Service & endpoints

- [ ] T4 Add `sketch/SketchRepository.java` — `findLiveById` + the list query with optional status/`q` filters, and the `done` EXISTS-join reusing the tattoo completed predicate (AC4, AC5)
- [ ] T5 Add `sketch/SketchService.java` — `save`/`get`/`delete` via `VersionedWrites`; `view()` overlays computed `done`; `save` validates reserved↔client and rejects `status=done` (AC2, AC3, AC4, AC6)
- [ ] T6 Add `sketch/SketchController.java` + `SketchInput` DTO — PUT/GET/GET-list/DELETE, Bearer-guarded, Bean-Validation on `title`/`status`/`reservedForClientId` (AC2, AC3, AC5, AC8)

## Mobile client

- [ ] T7 Add `apps/mobile/src/api/sketches.ts` — typed `save`/`get`/`list`/`delete` over `ApiClient`, mirroring `tattoos.ts` (AC9)

## Verification

- [ ] T8 Write Testcontainers integration tests (Postgres) for versioned create/update + retry/conflict, reserved↔client validation (both layers), done-computation via a completed tattoo, status/`q` list filtering, soft-delete, and auth — TDD, mapped to AC2–AC8 (testing skill)
- [ ] T9 Run QA against acceptance criteria (qa skill)
