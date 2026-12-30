# Sketch Library & Client Mode — Product Brief

> Epic: epic.md · Product: ../../mission.md

## Goals

Sketches are referenced across the app but have nowhere to live — `quote_item.sketch_id` and
`tattoo.sketch_id` point at a table that does not exist yet, and there is no way to show a client
the available flash. This epic:

1. Adds the `sketch` resource: one image per sketch, `title`, `tags`, `notes`, and an
   `available | reserved | done` status.
2. Lets Aya reserve a sketch for a specific client (`reservedForClientId`), so a one-off design
   isn't offered twice.
3. Derives **done** automatically from a completed tattoo that references the sketch — no manual flip.
4. Adds the owner **Sketches** library screen: a searchable, status-filtered thumbnail grid with
   upload, reserve, edit and delete.
5. Adds **client mode** — a locked, sketches-only view with no client names and no prices, left only
   with Face ID / the passcode.

## User Stories

- As the artist, I upload a flash sketch with a name, tags and notes so I can show it and later
  attach it to a quote or a completed tattoo.
- As the artist, I reserve a sketch for a specific client so I don't offer the same one-off design
  to someone else.
- As the artist, when I complete a tattoo that came from a sketch, that sketch shows as **done**
  without my having to change anything.
- As the artist, I filter the library by status and search by title or tag to find a design quickly.
- As the artist, I hand my phone or iPad to a client in **client mode** and they browse only the
  sketches — never client data, the calendar, settings, finances or any price — and I unlock with
  Face ID to leave.

## Success Criteria

1. A sketch holds exactly **one** image, uploaded to R2 via a presigned PUT (`Attachment.kind =
   sketch`); replacing it swaps the image. No hard deletes — soft delete (`deletedAt`).
2. Status is `available | reserved | done`. `reservedForClientId` is **required** when `reserved` and
   rejected otherwise — enforced by both a DB check constraint and API validation.
3. **done** follows from a completed tattoo that references the sketch, resolved consistently with the
   tattoo "done" rule (Asia/Jerusalem), never stored stale. (The computed-vs-stored choice is a tech-plan decision.)
4. The owner library renders a status-filtered, searchable square-thumbnail grid (3 columns iPhone,
   wider on iPad per the shared breakpoint); a reserved sketch shows the reserved-for client's name;
   per `SketchLibrary.html`.
5. **Client mode is a security boundary**: it shows only sketches, never a client name or any price,
   exposes no navigation to any other route, survives backgrounding / re-lock, and leaving it requires
   a successful Face ID / passcode check (reusing the foundation app-lock). Per `ClientMode.html`.
   Explicitly tested as a boundary.
6. **No prices anywhere** on sketches, in either the owner library or client mode (epic invariant).
7. Now the table exists, `quote_item.sketch_id` and `tattoo.sketch_id` gain real FKs to `sketch` (or
   are explicitly documented as intentional soft references, with the existing-row backfill handled).

## Out of Scope

- Recording client requests for sketch **variations** (decided **No**, data-model Decision #5,
  2026-11-15) — client mode shows the "אפשר לבקש וריאציה ייחודית חדשה" note but records nothing.
- **Multiple images** per sketch (one image only, like the tattoo photo).
- Picking a sketch **inside the calculator / on a quote item** (writing `quote_item.sketch_id`) — the
  QuoteItem write flow is owned by the calculator-quotes epic; see the tech plan's cross-epic note.
  This epic only adds the table, the FK, and the standalone library.
- **My Data** / monthly income and expenses (roadmap #7).
- **Email marketing** and everything phase 2.
