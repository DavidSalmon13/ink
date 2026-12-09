# Calculator Preview

> Epic: ../../epic.md
> Status: in-progress
> Branch: feat/calculator-quotes/additive-pricing
> Covers: apps/mobile/src/pricing/**, apps/mobile/src/features/calculator/**, apps/mobile/app/(tabs)/calculator.tsx, fixtures/pricing-vectors.json

## Overview

Aya prices a visit on the Calculator tab and sees the time and price update instantly, then copies the
quote to send on WhatsApp/Instagram — all without choosing a client and without saving anything. A pure
TypeScript pricing module computes the minutes and the agorot from the seeded `Settings` row; a shared
JSON test-vector file pins every number so the authoritative Java copy (next spec) can match it exactly.

This is the first spec of the Calculator & Quotes epic and implements the "instant preview + copy" half
of it. It serves brief goals 1–3 (one consistent price from the formula; several tattoos per visit with
an overridable estimate; copy to send with no client) and the success criteria "the preview and the API
agree on a shared set of test vectors (Aya anchor: S + minimal + light + hard = 100 min → 750 ₪)", "the summary breakdown
matches `Calculator.html` in RTL on iPhone and iPad", "copying works with no client and saves nothing",
and "all money is integer agorot".

Saving a quote, the client picker, the `quote`/`quote_item` tables and the Java pricing copy are the
next spec (`save-quote`); the card's Quotes tab and "קביעת תור" are `client-quotes`. This spec replaces
the app-shell placeholder at `app/(tabs)/calculator.tsx` and consumes the existing `GET /settings`
(api-conventions) read-only.

**Design:** `design/pages/Calculator.html` (iPhone) is the source of truth; there is no
`Calculator.ipad.html`, so the iPad layout reuses the iPhone composition centered in the pane (recorded
as a deviation). The client-picker block at the top of the mockup is intentionally omitted here (it is
`save-quote`). The copy-to-clipboard text has no mockup and uses the total-only format in AC6 (Aya asked
to drop the itemized detail, 2026-12-09).

## Goals & User Stories

As Aya:

- I add one or more tattoos (size, detail, shading, placement, design source) and see the visit's time
  and price update instantly.
- I can override any tattoo's estimated minutes, and I see a hint such as "דומה: ורד ≈ 60 דק׳".
- I can add a custom-design fee by tier (ready / adaptation / original), extra needles, a % or ₪ discount, or a manual final price.
- I copy the quote text to paste into WhatsApp or Instagram, with no client chosen and nothing saved.

## Acceptance Criteria

1. AC1 (pure pricing module): a dependency-free `src/pricing` computes, from a `Settings` value:
   - per item `estimatedMinutes = roundUpTo5( max(15, sizeBaseMinutes + detailAddMinutes +
     shadingAddMinutes + placementAddMinutes) )` — the four `estimateTables` entries are **additive
     minute offsets, not multipliers**; size, shading and placement (and detail) each add to the time.
     `roundUpTo5` rounds **up** to the next multiple of 5 with the float-error guard, and the 15-floor is
     kept for overrides and safety (the computed estimate is already a multiple of 5);
   - `visitMinutes = Σ items (override ?? estimated)`;
   - `base = minimumPriceAgorot + max(0, visitMinutes − minimumMinutes) × (hourlyRateAgorot / 60)`
     (550 agorot/min with the seed; the 350 ₪ minimum/needle-opening fee is charged once per visit and
     includes the first 30 min);
   - `design = Σ items designFeeOf(item)` — per item: `ready_sketch` 0 and `original_design` 10000 agorot
     are **flat** fees from `estimateTables.designFee`; `custom_adaptation` is **time-based**,
     `round(item.designMinutes × designHourlyRateAgorot / 60)` (200 ₪/hour with the seed, so its `designFee`
     entry is 0 and unused). `designMinutes` is a per-item input (free minutes) that adds **money only** and
     never affects time; design-source is still the only axis that adds money;
   - `extras = extraNeedles × extraNeedleCostAgorot`;
   - `subtotal = base + design + extras`; `discounted = applyDiscount(subtotal)` where percent subtracts
     `round(subtotal × value/100)` and amount subtracts `min(subtotal, valueAgorot)` (never below 0);
   - `computed = roundUpTo50(discounted)` — the recommended price is rounded **up** to the next multiple
     of 50 ₪ (5000 agorot) as the **last** step;
   - `final = priceOverrideAgorot ?? computed` — a manual override is used exactly as entered and
     **skips** the 50 ₪ rounding.

   All money is integer agorot and all minutes integer; nothing uses floating money.
2. AC2 (shared vectors): `fixtures/pricing-vectors.json` holds the seeded `Settings` defaults plus a
   `cases` array (input → expected minutes per item, `visitMinutes`, base/design/extras/discount,
   `computed`, `final`). It covers Aya's worked anchor (S + minimal detail + light shading + hard
   placement = 100 min → base 735 ₪ → rounded 750 ₪), one case per size, the four detail levels and the
   shading/placement tiers, the three design-source flat fees, round-up-to-50 boundary cases (a multiple
   of 50 stays; 735 → 750), the 15-minute floor, percent and amount discounts, and a manual override that
   bypasses rounding. The file is regenerated under the additive model. The `src/pricing` unit tests read
   this file and pass every case; the file is the contract the `save-quote` Java tests reuse.
3. AC3 (similar hint): `nearestCalibration(estimatedMinutes, calibrationPoints)` returns the point whose
   `minutes` is closest to the item's estimated (pre-override) minutes (ties → fewer minutes), rendered
   with a client-side English→Hebrew label map (rose→ורד, cherry→דובדבן, arm→זרוע, back→גב, deer→צבי,
   "figure with book"→דמות עם ספר) as "דומה: &lt;label&gt; ≈ &lt;minutes&gt; דק׳".
4. AC4 (item editor): each tattoo card matches `Calculator.html`'s `.item` — size (XS–XL with the cm
   sublabels), detail — **four levels** (מינימליסטי / בינוני / הרבה פרטים / מורכב מאוד, +0/20/45/75 min) —
   shading (ללא/עדינות/מלאות, +0/15/40) and design-source (רפרנס מוכן 0 ₪ / התאמה אישית 200 ₪/שעה /
   סקיצה מקורית שלי 100 ₪) segmented controls, the placement chips (spanning all three time tiers, +0/15/30,
   including the hard-tier locations ribs/neck/hands/feet/spine/sternum at the `hard` add); when
   **התאמה אישית** is selected a **"זמן עבודת עיצוב" (minutes) field** appears with the live price addition
   ("תוספת למחיר הקעקוע") beside it — design-work time feeds the price only, never the appointment duration;
   and a "זמן משוער … דק׳" field prefilled with the estimate, editable to set the override, with the hint and
   "אפשר לערוך ידנית"
   beside it. When the field holds a manual override, a "חזרה לאומדן" affordance clears it back to the
   computed estimate. Changing any control recomputes live. "קעקוע נוסף" adds an item; items can be
   removed; descriptions are per item.
5. AC5 (options + summary): "אפשרויות נוספות" holds the extra-needles stepper ("50 ₪ למחט נוספת"), the
   הנחה %/₪ selector + value ("ההנחה חלה על כל הביקור, כולל דמי העיצוב."), and the "מחיר ידני" override.
   The summary card lists משך ביקור / מחיר בסיס / דמי עיצוב / תוספת מחטים / הנחה / סה״כ exactly as the
   mockup (the design, needles and discount rows are hidden when zero), with the minimum-fee helper line.
   סה״כ shows the recommended price rounded up to the nearest 50 ₪; a manual מחיר ידני override is shown
   exactly as entered. Numbers and ₪ are isolated LTR runs.
6. AC6 (copy, no client): "העתקת הצעה" copies just the total to the clipboard — the single line
   `סה״כ: <total> ₪` — and shows the toast "ההצעה הועתקה". The itemized breakdown (per-tattoo lines and
   visit length) is intentionally omitted (Aya 2026-12-09: too much detail). No client is chosen, nothing
   is saved, and no "שמירת הצעה" button appears in this spec.
7. AC7 (fidelity): the screen uses only `src/ui` components and theme tokens, with logical start/end and
   light+dark support, and matches `Calculator.html` on iPhone. There being no `.ipad.html`, the iPad
   pane reuses the iPhone layout (recorded in the Changelog). The settings load shows the shared loading
   and error states; an error offers retry. Aya approves the copy text and prices 3 real past visits and
   accepts the results.
8. AC8 (reset the calculator): a clearly-labeled reset control clears the calculator back to a fresh
   single-item state — all tattoo items, their overrides, and the "אפשרויות נוספות" (needles, discount,
   manual price) return to defaults. Because the action is destructive it asks for confirmation before
   clearing. The control has no mockup in `Calculator.html` and is recorded as a deviation; it uses only
   `src/ui` components and tokens, logical start/end, light+dark.

## Technical Approach

- **`src/pricing` (pure TS, no React, no network).** `types.ts` (`Size`, `Detail`, `Shading`,
  `PlacementTier`, `DesignSource`, `QuoteItemInput`, `QuoteOptionsInput`, `QuoteBreakdown`) — `Detail` has
  four levels, `DesignSource` is `ready_sketch | custom_adaptation | original_design`, and `QuoteItemInput`
  carries a nullable `designMinutes` (used only for `custom_adaptation`), not `designHours`;
  `roundUpTo5.ts` (ceil to the next 5 with an `EPS ≈ 1e-6` to absorb float error just over a multiple);
  `roundUpTo50.ts` (ceil agorot to the next 5000); `estimate.ts` (`estimateItemMinutes` = the sum of the
  four additive offsets, `placementTierOf` via a placement-id → tier map); `calc.ts`
  (`calcQuote(input, settings) → QuoteBreakdown` with every agorot line — per-item `designFee` that is flat
  for ready/original and `designMinutes × designHourlyRateAgorot / 60` for custom_adaptation, and the final
  `roundUpTo50` after the discount); `calibration.ts`
  (`nearestCalibration` + the English→Hebrew label map). It takes a `Settings` value in; it does not
  fetch. Mirrors how the Java `app.ink.api.pricing` package will be structured in `save-quote`.
- **`fixtures/pricing-vectors.json`** at the repo root: `{ "settings": {…seed defaults…}, "cases": [ … ] }`,
  consumed by `src/pricing/__tests__` now and the Java suite later (architecture.md → Gotchas: both
  pricing copies must agree via shared vectors).
- **`src/features/calculator`.** `useSettings.ts` — a TanStack Query hook wrapping `getSettings`
  (`src/api/settings.ts`), so the feature never touches api-conventions' file. `calculatorState.ts` — a
  `useReducer` over the items + options. `ItemEditor.tsx` — one `.item` card built from
  `SegmentedControl`, `Chip`/`Chips`, `Field`, and the theme `Num` (a "זמן עבודת עיצוב" minutes field shows
  only for `custom_adaptation`, with its live "תוספת למחיר הקעקוע"); the estimate field is prefilled from
  `estimateItemMinutes` and becomes the override when edited; the hint comes from `nearestCalibration`.
  `Summary.tsx` — the breakdown `Card`, derived from `calcQuote`. `copyQuoteText.ts` — builds the AC6
  string. `CalculatorScreen.tsx` — composes the items + "קעקוע נוסף", the "אפשרויות נוספות" `details`
  (needle stepper from `IconButton` + `Num` inline, discount `SegmentedControl` + `Field`, manual-price
  `Field`), the summary, and the "העתקת הצעה" button (expo-clipboard `setStringAsync` + `useToast`).
  `app/(tabs)/calculator.tsx` replaces `PlaceholderScreen` with `<CalculatorScreen/>`.
- **Numbers/RTL** per the design-fidelity standard: every number / ₪ / דק׳ in its own isolated LTR
  `Text` (`theme/Num`), logical start/end only, tokens only, light+dark.
- **New dependency:** `expo-clipboard` (added to `apps/mobile`). No other new deps.
- **Change (2026-12-01).** Placement: `item.ts` `PLACEMENTS` gains the six hard-tier chips
  (ribs/neck/hands/feet/spine/sternum — Hebrew labels to confirm); they already map to the `hard` tier
  via `placementTierOf`, so `estimate.ts` and the seeded `estimateTables` are unchanged, and
  `fixtures/pricing-vectors.json` gains a hard-placement case to lock the 1.25 multiplier. Clear-override:
  `ItemEditor.tsx` shows a "חזרה לאומדן" control when `minutesOverride` is set, dispatching
  `minutesOverride: null`. Reset-all: a `reset` action in `calculatorState.ts` returns
  `initCalculatorState()`, invoked by a confirm-guarded control in `CalculatorScreen.tsx` (no mockup —
  recorded deviation).

## Out of Scope

- Saving quotes, the `quote`/`quote_item` tables, the V7 migration, the Java authoritative pricing copy,
  and `PUT`/`GET`/`DELETE /quotes` — `save-quote`.
- The client search / "לקוח חדש" / "שמירת הצעה" block at the top of the mockup — `save-quote`.
- The card's Quotes tab, reopening a saved quote, and the "קביעת תור" button — `client-quotes`.
- Editing the rates and estimate tables in Settings (uses the seeded row as is).

## Standards Applied

- [frontend/design-fidelity](../../../../../../standards/frontend/design-fidelity.md) — the Calculator
  tab copies `Calculator.html`; tokens only; logical start/end; isolated LTR number runs; light+dark;
  the no-`.ipad.html` and copy-text gaps are recorded, not invented.
- [global/git-workflow](../../../../../../standards/global/git-workflow.md) — branch
  `feat/calculator-quotes/calculator-preview`, conventional commits scoped `calculator-quotes`, PRs via
  the pr skill.

## Changelog

| Date | Author | Type | Change | Ref |
|---|---|---|---|---|
| 2026-12-09 | David Schwartzman | change | AC1 + AC4 + Technical Approach: design-source pricing redefined per Aya. Relabel סקיצה מוכנה→**רפרנס מוכן** (0 ₪); עיצוב מקורי→**סקיצה מקורית שלי**, now a **flat 100 ₪** (was 200 ₪); **התאמה אישית** becomes **time-based** — a new per-item free-minutes field "זמן עבודת עיצוב" priced at `designMinutes × designHourlyRateAgorot / 60` (200 ₪/hour, the rate already seeded in V3), shown with a live "תוספת למחיר הקעקוע". `designMinutes` feeds the price only, never the appointment duration (`זמן משוער` stays independently editable). `fixtures/pricing-vectors.json` regenerated (shared contract — save-quote Java copy in lockstep); `designFee` reshaped (ready 0 / custom 0 / original 10000) + `designHourlyRateAgorot` now read by the calc. data-model.md Pricing + Decision #3 updated. — Aya 2026-12-09: original sketches cost more and custom work should be billed by the hours she sits on the design | — |
| 2026-11-25 | david-schwartzman | created | Initial shaping (role: Both, mode: setup, test mode: TDD). Decisions: client section deferred to save-quote; client-side Hebrew calibration-label map with nearest-by-estimated-minutes; itemized copy text. Noted deviations: no `Calculator.ipad.html` (iPad reuses the iPhone layout); the mockup's sample hint "דומה: דובדבן ≈ 80" is illustrative — the implementation uses the data-model nearest-point rule, to confirm with Aya in T10. | — |
| 2026-12-09 | David Schwartzman | change | AC6: "העתקת הצעה" now copies only the total line `סה״כ: <total> ₪`; the itemized breakdown (per-tattoo `<description> · <size> · <shading?> · <minutes> דק׳` lines, the `הצעת מחיר` heading and `משך ביקור`) is dropped. `copyQuoteText` now takes just the breakdown; `calculator.test.tsx` AC6 assertion updated. — Aya: the copied quote had excessive detail, she only wants the price to paste into WhatsApp/Instagram | — |
| 2026-12-02 | David Schwartzman | deviation | T5: the item editor's detail control now has **4** options (מינימליסטי/בינוני/הרבה פרטים/מורכב מאוד) and the design-source control shows **3 new** options (סקיצה מוכנה/התאמה אישית/עיצוב מקורי) with the flat fee as a ₪ sublabel, and the "שעות עיצוב" field is removed — diverging from `Calculator.html`, which still shows the old 3 detail labels, the old design-source labels and the hours field. The mockup's visual style is kept; only the option set follows the recalibrated spec (AC4). Same deviation pattern as the hard-tier chips. | — |
| 2026-12-02 | David Schwartzman | change | AC1/AC2/AC4/AC5 + Technical Approach: pricing formula recalibrated per Aya — estimated minutes switch from multiplicative (sizeBase × detail × shading × placement) to **additive** (sizeBase + detailAdd + shadingAdd + placementAdd); size/shading/placement each add time. New weights: size XS40/S55/M75/L110/XL160, detail now **4 levels** +0/20/45/75, shading +0/15/40, placement +0/15/30. Design fee becomes a **flat ₪ tier** (סקיצה מוכנה 0 / התאמה אישית 100 / עיצוב מקורי 200), replacing hours×rate — removed the שעות עיצוב field, `designHours`, `designHourlyRateAgorot`, and the client-reference source. Added `roundUpTo50`: the recommended price rounds up to the next 50 ₪ as the last step; a manual override skips it. `fixtures/pricing-vectors.json` regenerated (shared contract — save-quote Java copy + V7 columns reshaped in lockstep). data-model.md Pricing/estimate tables + Decision #3 updated. Reopened from done. — Aya: the calculator still mispriced real visits; old multiplicative weights over-weighted size and double-counted complexity | — |
| 2026-12-01 | David Schwartzman | change | AC4 + new AC8: expose hard-tier placement chips (ribs/neck/hands/feet/spine/sternum, `hard`=1.25); add "חזרה לאומדן" to clear a manual minutes override; add a confirm-guarded "reset all" control; dropped the hard-chips Out-of-Scope exclusion — Aya's feedback (voice note 2026-11-29): body location often didn't change the price, no way to clear an override, no way to start over | — |
| 2026-12-01 | David Schwartzman | verification | T9 + T10 signed off. T9: iPhone + iPad screenshots compared side-by-side with `Calculator.html` — parity confirmed, no new deviations beyond those already recorded. T10: Aya approved the copy text, priced 3 real past visits with the calculator and accepted the results, and **confirmed the "similar" hint behaviour** — the nearest-calibration-point rule is correct, resolving the earlier illustrative "דובדבן ≈ 80" open question. | qa-report.md |
| 2026-11-25 | david-schwartzman | deviation | T9 (in-repo half; screenshot pass still owed on an iOS simulator/device). Implemented deviations from `Calculator.html`: (1) the top client block — search, "לקוח חדש", picked-client pill, helper — is omitted (save-quote). (2) The "שמירת הצעה" button, its "אחרי השמירה: קביעת תור" helper, and the "קביעת תור" flow are omitted (AC6: nothing is saved; they belong to save-quote/client-quotes). (3) No `Calculator.ipad.html`: iPad reuses the iPhone composition capped at `CALC_MAX_WIDTH` (440px) and centered. (4) The "דומה:" hint uses the nearest-calibration-point rule, not the mockup's illustrative "דובדבן ≈ 80" (confirm with Aya, T10). (5) Copy text has no mockup; it follows the AC6 itemized format. (6) Added a shared `minus` glyph to `src/ui/Icon.tsx` for the needle stepper (icon infra, reusable). Spacing/visual parity vs the mockup on a real iPhone/iPad is still to be screenshot-verified in T9. | qa-report.md |
