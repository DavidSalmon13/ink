# Tasks — Tattoo Photo

> Epic: completed-tattoos
> Spec: 2026-12-10-tattoo-photo
> Branch: feat/completed-tattoos/tattoo-photo
> PR: https://github.com/DavidSalmon13/ink/pull/108

## API

- [x] T1 Add `attachPhoto`/`removePhoto` to `tattoo/TattooService.java` — load live tattoo (404); validate
      attachment live + `kind = tattoo_photo` (404/422); single-use guard (409 `conflict`); replace swaps and
      soft-deletes the old attachment; idempotent on the same id; remove clears + soft-deletes (AC1–AC5)
- [x] T2 Add `PUT /tattoos/{id}/photo` + `DELETE /tattoos/{id}/photo` to `tattoo/TattooController.java` with a
      `PhotoInput(attachmentId)` record — PUT returns `TattooView`, DELETE returns 204, Bearer-guarded (AC1, AC8)
- [x] T3 Extend the `tattoo-api`-owned `TattooService.delete` and `softDeleteForAppointment` to soft-delete the
      tattoo's photo attachment when present — coordinated cross-spec edit (AC6)

## Mobile

- [x] T4 Add `attachTattooPhoto`, `removeTattooPhoto`, and `uploadAndAttachTattooPhoto` to
      `apps/mobile/src/api/tattoos.ts`, the last reusing `attachments.ts#uploadAttachment` (AC9)

## Verification

- [x] T5 Write Testcontainers integration tests (Postgres) — attach (both tattoo kinds), replace-swap,
      idempotency, wrong-kind/unknown attachment, single-use 409, remove, delete/appointment-delete cascade,
      re-save photo preservation, and auth — TDD, failing first, mapped to AC1–AC8 (testing skill)
      _(written + compiling; not run locally — Docker unavailable, setup-mode waiver, CI to confirm green)_
- [x] T6 Run QA against acceptance criteria (qa skill)
      _(qa-report.md: PASS WITH NOTES, setup mode — all 10 ACs verified by inspection + mapped IT;
      API ITs not run locally (Docker/CI), one unrelated pre-existing mobile theme-test EOL failure)_
