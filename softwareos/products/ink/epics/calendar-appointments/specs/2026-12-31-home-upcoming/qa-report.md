# QA Report — Home Upcoming Appointments

> Spec: spec.md
> Date: 2026-12-31 · QA by: David Schwartzman · Mode: setup
> Verdict: PASS WITH NOTES

## Acceptance Criteria

| AC | Criterion | Result | Evidence |
|---|---|---|---|
| AC1 | Hook returns the next 3 upcoming (live, scheduled, `passed === false`) appointments, soonest first, any day; forward range from start of today (Asia/Jerusalem) to +1yr; filter/sort/cap on device; `passed` never recomputed | pass | `selectUpcoming` unit tests (`home-upcoming.test.tsx` — filter scheduled & !passed, sort asc, cap 3, excludes passed/cancelled); `useUpcomingAppointments.ts:34-45` (`dayRange(now).from` + 1yr horizon, `select` → `selectUpcoming`) |
| AC2 | Section renders per `Home.html`: time + duration, accent bar, client name + description, chevron; tap → `/calendar`; ≤ 3 rows, soonest first | pass | `UpcomingAppointments.tsx` (`Rows`/`Row chevron`, `Num` time+duration, `t.colors.primary` accent bar, name/description stack, `onPress` → `router.navigate('/calendar')`); render test asserts a row per appointment with name + description; cap/order from AC1 |
| AC3 | Client name joined on-device via `useClientNames()`; missing/loading falls back to a neutral placeholder; no money on Home | pass | render test "falls back to a neutral name" (shows "לקוח" when the client isn't in the roster); `UpcomingAppointments.tsx` `names?.get(a.clientId) ?? NAME_FALLBACK`; no agorot/₪ rendered |
| AC4 | Empty state "אין תורים קרובים" with "תור חדש" → `/calendar`; loading shows no error | pass | render test "shows the empty state" (both strings); component returns `EmptyState` when the list is empty, no error branch |
| AC5 | `index.tsx` renders the component through the section slot — the only change; header/"עוד"/nav unchanged | pass | Inspection of `app/(tabs)/index.tsx` diff — the hardcoded `SectionHeader`+`EmptyState` block replaced by `<UpcomingAppointments />` (+ one import); header, "עוד" grid and navigation untouched |
| AC6 | Fidelity — `src/ui` + tokens only, logical start/end, isolated LTR `Num`, light + dark, matches `Home.html` on iPhone; tests + QA pass | pass (inspection) | `src/ui` (`Rows`/`Row`/`EmptyState`/`Button`) + theme tokens + `Num`; no `.ipad.html` (iPhone composition reused). **No live simulator screenshot** — see Notes |

## Checks Run

- build (API): n/a — this spec is mobile-only (no backend change)
- typecheck (mobile): `npm run typecheck` (`tsc --noEmit`) — pass
- lint (mobile): `npx eslint` on `src/features/home`, the test, and `app/(tabs)/index.tsx` — pass (0 problems)
- tests (scoped): `npx jest __tests__/home-upcoming.test.tsx` — pass (5 passed: 2 selector + 3 render)
- tests (full suite): pre-existing 2 failures in `__tests__/reopen-edit.test.tsx` only — unrelated, outside this branch's diff (see Notes)

## Issues Found

(none) — no defects in the spec's implementation.

## Notes

- **AC6 verified by inspection, not a screenshot.** There is no iOS simulator on the Windows dev host (the same
  waiver prior calendar/Home specs recorded), so the side-by-side screenshot in the design-fidelity "Done means"
  checklist was not produced. The section is built from `src/ui` components + theme tokens and matches
  `design/pages/Home.html`'s "התורים הקרובים" card (time/duration column, 3px primary accent bar, name +
  description, forward chevron). The one literal in the component is the 3px accent-bar width / 2px radius, which
  mirrors the mockup's inline style; everything else is tokens. This caps the verdict at PASS WITH NOTES.
- **Behavior differs from the literal title.** The section title stays "התורים הקרובים · היום" (from `Home.html`)
  but, per the owner's decision at shaping, it lists the next 3 upcoming appointments across **any** day, not only
  today — and the empty copy is "אין תורים קרובים" (was app-shell's "אין תורים היום"). Recorded in the spec.
- **Pre-existing unrelated failures.** The full mobile suite shows 2 failures in `__tests__/reopen-edit.test.tsx`
  (calculator reopen-edit), untouched by this branch — not home-upcoming's.
- **Hygiene.** T0–T4 `[x]`; T5 (this QA) in progress. Changelog has the `created` row; spec `> Status: in-progress`
  matches reality. No PR yet / no `> PR:` line — expected; the pr skill records it.
