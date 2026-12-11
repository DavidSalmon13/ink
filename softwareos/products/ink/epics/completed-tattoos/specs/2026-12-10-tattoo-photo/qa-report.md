# QA Report — Tattoo Photo

> Spec: spec.md
> Date: 2026-12-11 · QA by: David Schwartzman · Mode: setup
> Verdict: PASS WITH NOTES

## Acceptance Criteria

| AC | Criterion | Result | Evidence |
|---|---|---|---|
| AC1 | `PUT /tattoos/{id}/photo` sets `photo_attachment_id`, returns `TattooView` (incl. `done`); works for appointment-linked + manual; 404 on missing/deleted tattoo | pass | `TattooService.attachPhoto` (TattooService.java:91-105), `requireLiveTattoo` 404 (120-126), controller PUT (TattooController.java:98-101); IT `attachingToAManualTattoo…`, `attachingToAnAppointmentLinkedTattooSucceeds`, `attachingToAnUnknownOrSoftDeletedTattooIs404` (TattooPhotoIT.java:200-237) |
| AC2 | Attachment must be live + `kind='tattoo_photo'`; unknown/deleted → 404; wrong kind → 400 `validation_failed` with `details.fields.attachmentId` | pass | `requirePhotoAttachment` (TattooService.java:129-138); IT `attachingAnUnknownOrSoftDeletedAttachmentIs404`, `attachingAnAttachmentOfTheWrongKindIs400ValidationFailed` (TattooPhotoIT.java:241-263) |
| AC3 | Different photo → soft-delete previous then set (swap); same id → no-op 200, no version bump | pass | idempotency early-return (TattooService.java:93-95), swap soft-delete (98-102); IT `replacingThePhotoSwapsItAndSoftDeletesTheOldAttachment`, `attachingTheSameAttachmentAgainIsANoOp` (TattooPhotoIT.java:267-295) |
| AC4 | An attachment backs at most one tattoo; already-used → 409 `conflict`, no change | pass | `requireAttachmentUnused` native query (TattooService.java:141-148); IT `attachingAnAttachmentAlreadyUsedByAnotherTattooIs409Conflict` asserts 409 + tattoo2 unchanged (TattooPhotoIT.java:299-312) |
| AC5 | `DELETE /tattoos/{id}/photo` clears + soft-deletes, 204; idempotent; 404 on missing/deleted tattoo | pass | `removePhoto` (TattooService.java:109-117), controller DELETE 204 (TattooController.java:103-106); IT `removingThePhotoClearsItAndSoftDeletesTheAttachment`, `removingIsIdempotentAndRequiresALiveTattoo` (TattooPhotoIT.java:316-336) |
| AC6 | Soft-deleting a tattoo cascades to its photo attachment — via `DELETE /tattoos/{id}` and `softDeleteForAppointment` | pass | `delete`→`cascadePhotoDelete` (TattooService.java:79-82, 151-156), `softDeleteForAppointment` (205-213); IT `deletingATattooSoftDeletesItsPhotoAttachment`, `deletingAnAppointmentSoftDeletesItsTattoosPhotoAttachment` (TattooPhotoIT.java:340-365) |
| AC7 | Photo survives re-saving its appointment (reconcile preserves `photo_attachment_id`) | pass | survivors left untouched in `syncForAppointment` (TattooService.java:194-199); IT `aPhotoSurvivesReSavingItsAppointment` asserts id retained + not soft-deleted (TattooPhotoIT.java:369-381) |
| AC8 | Both endpoints require Bearer; 401 without; shared error envelope | pass | Bearer-guarded by global filter (controller class doc, TattooController.java:25-34); IT `thePhotoEndpointsRequireTheOwnerToken` asserts 401 on PUT + DELETE (TattooPhotoIT.java:385-395) |
| AC9 | `tattoos.ts` gains `attachTattooPhoto`, `removeTattooPhoto`, `uploadAndAttachTattooPhoto` (reusing `uploadAttachment`); display reuses `getDownloadUrl` | pass | tattoos.ts:82-108 (all three typed over `ApiClient`, `uploadAndAttachTattooPhoto` calls `uploadAttachment` with `kind:'tattoo_photo'`); `npm run typecheck` green |
| AC10 | `./gradlew build` (incl. Testcontainers IT) + mobile typecheck/lint/test pass; CI green | not verifiable (locally) | API `compileJava`+`compileTestJava` pass; full `gradlew build` not run — Docker unavailable (setup waiver, T5); mobile typecheck + lint pass; mobile `npm test` 356/357 (the one failure is unrelated — see Notes); CI not yet run |

## Checks Run

- build (API, compile only): `./gradlew compileJava compileTestJava` — pass (clean)
- build (API, full incl. IT): `./gradlew build` — **not run** — Docker unavailable; Testcontainers Postgres cannot start (setup-mode waiver recorded in tasks.md T5)
- lint (mobile): `npm run lint` — pass (0 errors, 2 warnings on untouched `AppointmentEditorModal.test.tsx`)
- typecheck (mobile): `npm run typecheck` — pass
- tests (mobile): `npm test` — 356 passed, 1 failed (356/357 suites 38/39); the single failure is unrelated (see Notes)
- tests (API integration): `TattooPhotoIT` — **not run** — Docker unavailable; written + compiling, AC1–AC8 mapped

## Issues Found

| # | Severity | Issue | Route |
|---|---|---|---|
| 1 | low | `__tests__/theme/gen-theme.test.ts` fails on a CRLF/line-ending mismatch between committed `tokens.generated.ts` and freshly rendered output (Windows). Pre-existing, untouched by this branch. | note (not this spec) |

## Notes

- **Mode: setup.** Verdict capped at PASS WITH NOTES. All ten ACs are backed by code inspection with `file:line` plus AC-mapped Testcontainers integration tests; AC1–AC8 additionally have a dedicated IT case each.
- **API integration tests not executed locally.** Docker is unavailable in this environment, so `TattooPhotoIT` (and the full `./gradlew build`) could not run. The suite is written and compiles cleanly (`compileTestJava` green). This is the setup-mode waiver already recorded against T5 — **CI must confirm the IT suite green before merge.** Under production mode, an unexecuted IT would downgrade AC1–AC8/AC10 to FAIL; in setup it stands as PASS WITH NOTES.
- **One mobile test failure is unrelated to this spec.** `gen-theme.test.ts` compares the committed generated theme to a fresh render and diffs only on line endings (CRLF on Windows). The branch changes no theme files (`git diff main...HEAD` shows none under `apps/mobile/src/theme` or `__tests__/theme`). Not a defect in this slice.
- **Lint warnings** are on `AppointmentEditorModal.test.tsx`, untouched by this branch — noise, not introduced here.
- **No PR yet.** `tasks.md` has no `> PR:` line and no PR is open for the branch. Opening the PR (pr skill) is the next step; CI on that PR is where AC10's "CI is green" gets its evidence.
