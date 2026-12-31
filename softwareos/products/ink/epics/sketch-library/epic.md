# Sketch Library & Client Mode

> Product: ../../mission.md
> Status: planning
> Created: 2026-12-30 · Roles planned: PM, Tech

## Summary

Aya's flash sketches become a first-class library. She uploads a sketch with a title, tags and
notes, sees them as a thumbnail grid filtered by status (available / reserved / done), and can
reserve a sketch for a specific client. A sketch turns **done** on its own once a completed tattoo
references it — the link already carried by the nullable `tattoo.sketchId`. "Client mode" is a
locked-down, app-local view that shows **only** the sketches — no client names, no prices, no other
route — and can only be left with Face ID or the passcode. It is the one screen Aya can safely hand
to a client across the counter.

This is roadmap #6, the first epic whose UI already has both mockups (`SketchLibrary.html`,
`ClientMode.html`) and whose table (`sketch`) the earlier epics have been deferring to
(`quote_item.sketch_id`, `tattoo.sketch_id` are nullable references with no FK until now).

## Documents

- [Product brief](product-brief.md)
- [Tech plan](tech-plan.md)

## Specs

| Spec | Status | Branch |
|---|---|---|
| 2026-12-30-sketch-api | in-progress | feat/sketch-library/sketch-api · [#111](https://github.com/DavidSalmon13/ink/pull/111) |
