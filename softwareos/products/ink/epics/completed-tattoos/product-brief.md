# Completed Tattoos & Gallery — Product Brief

> Epic: epic.md · Product: ../../mission.md

## Goals

Once an appointment passes there is no record of the actual work — no done-tattoo list, no
photos, no portfolio — and pre-app work isn't captured at all. This epic:

1. Makes tattoo records appear and flip to "done" automatically from appointments, with zero
   manual bookkeeping.
2. Lets Aya attach one photo per completed tattoo.
3. Lets Aya add historical / no-appointment tattoos by hand so the history is complete.
4. Produces an automatic work gallery with each photo shown exactly once.

## User Stories

- As the artist, when an appointment passes I see its tattoo(s) marked done on the client card
  without doing anything.
- As the artist, I can attach one photo to a completed tattoo (and replace it).
- As the artist, I can record a tattoo I did before the app existed, with no appointment, so my
  history is complete.
- As the artist, I can optionally record the actual duration of a tattoo (for later
  time-estimate calibration).
- As the artist, I have an automatic gallery of all my photographed completed work, each photo
  shown once, with no prices.

## Success Criteria

1. Saving an appointment auto-creates one tattoo per quote item (or one if no quote); re-saving
   does not duplicate them (idempotent).
2. A tattoo shows as done exactly when its appointment has passed (Asia/Jerusalem) and isn't
   cancelled; cancelled or future appointments hide it. "Done" is computed, never stored.
3. A manually-created tattoo (no appointment) uses its own `completedAt`.
4. Each tattoo holds at most one photo, uploaded to R2 via a presigned URL; replacing swaps the image.
5. The gallery returns every completed tattoo that has a photo, each photo exactly once, and never
   shows a price.
6. No hard deletes — tattoos use soft delete (`deletedAt`).

## Out of Scope

- Sketch library and client mode (roadmap #6 — its own epic). `tattoo.sketchId` stays a nullable
  reference with no FK until that epic adds the `sketch` table.
- Monthly income / "My Data" aggregation (roadmap #7).
- Healing tracking and multiple photos per tattoo (explicitly out per roadmap).
