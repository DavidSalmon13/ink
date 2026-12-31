# Standards for Home Upcoming Appointments

The following standards apply to this work.

---

## frontend/design-fidelity

The design in `design/` is the source of truth for every screen. Frontend work copies it; it doesn't
reinterpret it.

- Styles come only from `tokens.json` (via the app's theme module) — no hard-coded hex/sizes/spacing/radii.
- Reuse the design-system components (`src/ui`); a new component must look like it belongs on
  `design-system.html`.
- RTL: logical sides only (`start`/`end`), never `left`/`right`. Numbers, times and ₪ in their own isolated
  LTR `<Text>` (`Num`).
- Hebrew wording exactly as the mockup (e.g. the section title "התורים הקרובים · היום").
- Light + dark via the tokens' paired values; status never shown by color alone.
- Done = matches the cited page (`design/pages/Home.html`) in layout, hierarchy, spacing, typography and Hebrew
  text on iPhone (and iPad when an `.ipad.html` exists — here there is none, so the iPhone composition is reused);
  every state (empty, loading) works; deviations recorded in the Changelog.

---

## global/git-workflow

Branch off `main` per spec (`feat/<epic>/<spec>`), never commit on `main`, conventional commits scoped to the
epic (`feat(calendar-appointments): …`), PRs via the pr skill. Never `--no-verify`.
