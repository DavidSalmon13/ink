# QA Report — Calendar View

> Spec: spec.md
> Date: 2026-12-01 · QA by: David Schwartzman · Mode: setup
> Verdict: PASS WITH NOTES

## Acceptance Criteria

| AC | Criterion | Result | Evidence |
|---|---|---|---|
| AC1 | iPhone day view / iPad week grid + sidebar, tokens only, light + dark | pass | `CalendarScreen.tsx:923` width≥768 split (`WeekView`/`DayView`); both platform `describe` blocks render; styling via `useTheme()` tokens throughout |
| AC2 | Range query (Israel day boundaries), 09:00–19:00 positioning, client name from cached roster + neutral fallback | pass | `useCalendar.ts:20` `useWeekAppointments` over `listAppointmentsByRange`; `calendarDates.ts:100` `minutesFromTimelineStart`; tests "named from the roster" + "neutral fallback for … missing client" |
| AC3 | Cancelled dashed + struck-through + words ("בוטל — לא נכלל בהכנסות" / "בוטל") | pass | `CalendarScreen.tsx:188`; test asserts `textDecorationLine: line-through` and the Hebrew text |
| AC4 | Now-line on today's timeline/column only | pass | `DayTimeline`/`WeekGrid` `showNow`/`weekHasToday`; test "marks current time on today and disappears when another day is selected" |
| AC5 | Loading / error (retry) / empty states + pull-to-refresh + focus refetch | pass | 3 state tests pass; `RefreshControl` + `useFocusEffect` in `CalendarScreen.tsx:934,454` |
| AC6 | Strip / mini-month highlight selected day, re-render on select, dots on busy days | pass | `WeekStrip`/`MiniMonth`; day-select test + empty-state-after-select test |
| AC7 | "תור חדש", appointment press, un-mocked toggles rendered but inert; deviations in Changelog | pass | test "renders תור חדש and the day/week toggle but neither changes the view"; Changelog records inert editor entry points |
| AC8 | No prices / money anywhere on the calendar | pass | test "never shows a price anywhere" (`queryByText(/₪/)`, `/500/` → null); `agreedPriceAgorot` in payload never rendered |

## Checks Run

- build: n/a (Expo RN app — no standalone build step; typecheck stands in)
- lint: `npx expo lint` — pass
- typecheck: `npx tsc --noEmit` — pass
- tests (scoped): `npx jest __tests__/calendar.test.tsx` — pass (11/11)
- tests (full): `npx jest` — 254 passed, 1 failed (255 total)

## Issues Found

| # | Severity | Issue | Route |
|---|---|---|---|
| 1 | low | `__tests__/theme/gen-theme.test.ts` fails locally — environmental, not a code defect (see Notes) | none (CI green) |

## Notes

- **The single full-suite failure is a Windows line-ending artifact, unrelated to this spec.** `git config core.autocrlf` is `true`, so `src/theme/tokens.generated.ts` is checked out with CRLF line endings (`od -c` shows the file opens with `/ * * \r \n`). The test compares that file against `renderTheme()`, which joins with `\n` (LF), so all 238 lines mismatch while the visible content is byte-identical. The calendar-view branch touches no theme/tokens/generator files, and `npm run gen:theme` cannot run on this machine (the generator needs Node 24 type-stripping; the machine has Node 22). CI checks out LF and passes. This caps the verdict at PASS WITH NOTES rather than clearing it to PASS.
- T7 (this QA task) is the only open task; T1–T6 are complete. PR [#92](https://github.com/DavidSalmon13/ink/pull/92) is recorded in tasks.md.
