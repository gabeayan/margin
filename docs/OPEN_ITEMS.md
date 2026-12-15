# OPEN ITEMS

Things only a person can finish, or that ship flagged. Each is visible to users where it matters.

## Needs you

1. **Feedback email.** `FEEDBACK_EMAIL` in `margin.config.json` is empty, so the Feedback page shows
   a note that no address is set yet and a link to GitHub issues instead of a mailto. Set it,
   push, and the mailto appears.
2. **Your gearbox numbers.** `docs/validation/baja-gearbox.md` (git-ignored) has every field blank,
   so `packages/engine/test/validation.test.ts` skips its comparisons. Fill in the inputs and your
   hand results; `pnpm test` will then compare the engine against them.

## Data flagged needs-verification (shown in the app)

3. **Bearing catalogue (33 SKF 60xx/62xx/63xx entries).** Values were read from SKF product pages
   (URL per entry) on 2026-12-15. Every entry is `verified: false`, and the app says so on every
   bearing check. Check each value against the current SKF catalogue before relying on it.
4. **Geometry factor J.** Digitized from Shigley 10e Fig. 14-6 (about ±0.005). Every gear bending
   check shows the flag; users can enter J from AGMA 908 or their supplier instead.
5. **Material library.** Hardness and grade assumptions (Shigley Tables A-21/A-23, AGMA Tables 3/4)
   depend on section size and heat-treat quality. Every library material carries the flag; confirm
   with the supplier.

## Known limits (by design, stated on the Methods page)

6. Screening-level only: no shaft fatigue, keys, splines, helical gears or duty cycles (see SPEC
   backlog). Bearing fit guidance was not built because it was not sourced (DECISIONS E-023).
7. Temperatures above 250 °F: AGMA gives no KT, so gear checks report "incomplete".

## Checks to repeat after changes

8. **Lighthouse.** Run on the live home page after each site change. The last run is recorded in
   PROGRESS item 72.
