# QA Report — Appointment Editor

> Spec: spec.md
> Date: 2026-12-01 · QA by: David Schwartzman · Mode: setup
> Verdict: PASS WITH NOTES

## Acceptance Criteria

| AC | Criterion | Result | Evidence |
|---|---|---|---|
| AC1 | Modal matches `CalendarNewAppointment.html`/`.ipad.html` (tokens, RTL, light/dark), minus the quote row; create/edit titles; ביטול + שמירת תור footer | pass | `AppointmentEditorModal.tsx:190-252` (title `:193` "תור חדש"/"עריכת תור"; footer `:195-205`); `AppointmentEditorModal.test.tsx:72,86`; T11 static design-fidelity audit (tokens-only, no hardcoded colors, logical RTL, iPad width via `modalMaxWidth`) |
| AC2 | "תור חדש" opens create mode, date defaulted to the selected day | pass | `CalendarScreen.tsx:410` (iPhone) + `:852` (iPad) `openCreate(selectedDay)`; create-mode prefill `AppointmentEditorModal.tsx:67-69`; test `AppointmentEditorModal.test.tsx:94` |
| AC3 | Tapping an appointment block opens edit mode, prefilled with its `version` | pass (inspection) | `CalendarScreen.tsx:151` (`AppointmentBlock`) + `:482` (`WeekAppointmentBlock`) `openEdit(appointment)`; prefill + version `AppointmentEditorModal.tsx:71-78,97-98`. No unit test — behavioral glue (see Notes) |
| AC4 | Client via the reused picker; required; serializes `clientId` | pass | `AppointmentEditorModal.tsx:207` (`ClientPicker`), `:112` required gate, `:155` `clientId: client.id`; `AppointmentEditorModal.test.tsx:72` |
| AC5 | Date/time compose a DST-correct Asia/Jerusalem `startAt`; invalid blocked inline | pass | `AppointmentEditorModal.tsx:123-138`; `calendarDates.test.ts` (`composeIsraelStartAt` winter/summer/DST/leap/midnight + invalid); `AppointmentEditorModal.test.tsx:147` |
| AC6 | Duration (>0), price → integer agorot (≥0), description ≤200; inline Hebrew errors | pass | `AppointmentEditorModal.tsx:140-147`; `price.test.ts` (100% coverage); `AppointmentEditorModal.test.tsx:157` |
| AC7 | Upsert (create fresh UUID/no version; edit sends version); success toast + `['appointments']` invalidation; conflict/validation/offline handling | pass | `AppointmentEditorModal.tsx:154-187`; `useSaveAppointment.test.tsx` (create/edit/version_conflict/validation_failed/NetworkError); `AppointmentEditorModal.test.tsx:112` |
| AC8 | ביטול/close discards without API; save disabled until valid + loading state | pass | `AppointmentEditorModal.tsx:196` (cancel→onClose), `:201-202` (`loading`/`disabled`); `AppointmentEditorModal.test.tsx:102,135` |
| AC9 | No status/cancel, delete, notes, or saved-quote controls | pass | Inspection of `AppointmentEditorModal.tsx:206-250` (only client/date/time/duration/price/description); `AppointmentEditorModal.test.tsx:86` |

## Checks Run

- build: n/a — Expo app, no discrete build script (`typecheck` stands in)
- lint: `expo lint` — pass (0 errors; 2 pre-existing `require()` warnings in `AppointmentEditorModal.test.tsx:25-26`)
- typecheck: `tsc --noEmit` — pass
- tests: `jest` (full suite) — fail (302 passed, 2 failed) — both failures are the pre-existing, unrelated `client-quotes.test.tsx` timeout. Spec-scoped suites (`appointments` + `calendar`) are green: 49/49.

## Issues Found

| # | Severity | Issue | Route |
|---|---|---|---|
| 1 | high | Full repo test suite is red: `client-quotes.test.tsx` ("delete a quote…") times out (~5000ms per-test / hangs in isolation). Pre-existing and unrelated to this spec (reproduces with this spec's changes stashed; quotes feature shares no module changed here). Blocks the `pr` skill's verification. | /hotfix on the client-quotes test |

## Notes

- **Verdict is setup-mode PASS WITH NOTES.** Every AC passes with evidence and this spec's own suite is green (49/49); the only red is the external pre-existing `client-quotes` flake (Issue 1). Under `production` mode this red full suite would cap at FAIL — fix Issue 1 before `/go-production`.
- **AC3 and the T12–T14 calendar wiring have no unit tests.** The spec's TDD plan front-loaded tests for the pure helpers, save hook, and modal (T1–T4); the provider + `CalendarScreen` wiring is behavioral glue and there is no `CalendarScreen` component test in the repo to extend. AC3 verified by code inspection; exercise it by hand (tap a day-timeline block and an iPad week-grid block → editor opens prefilled) before relying on it.
- **T11 design-fidelity: simulator screenshot waived** (setup mode; no iOS simulator on the Windows dev host) — recorded as a Changelog deviation. Eyeball the modal on a real iPhone/iPad against the mockups before `/go-production`.
- **No PR yet** — `> PR:` not recorded in tasks.md and no open PR. Next step is the `pr` skill (but fix Issue 1 first, or the PR verification will be red).
- The 2 lint warnings are `require()`-style imports in this spec's own test file (`AppointmentEditorModal.test.tsx:25-26`); non-blocking, worth a tidy-up if that pattern isn't intentional.
