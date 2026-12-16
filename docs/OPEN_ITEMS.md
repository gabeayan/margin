# OPEN ITEMS

Things only a person can finish, or that ship flagged. Each is visible to users where it matters.

## Needs you

1. **Turn on direct feedback sending.** FormSubmit is gone; the forms now post to Web3Forms.
   Get a free access key at https://web3forms.com (enter gabeayan@gmail.com; the key arrives by
   email), put it in `WEB3FORMS_KEY` in `margin.config.json`, and push (or send it to Claude).
   The key is meant to be public. Until then, Send offers a prefilled email to `FEEDBACK_EMAIL`.
2. **Your gearbox numbers.** `docs/validation/baja-gearbox.md` (git-ignored) has every field blank,
   so `packages/engine/test/validation.test.ts` skips its comparisons. Fill in the inputs and your
   hand results; `pnpm test` will then compare the engine against them.
3. **Private repository.** Needs GitHub Pro (or higher) to keep Pages running from a private repo
   (DECISIONS D-024). If you have it: Settings → General → Danger Zone → Change visibility.
4. **Usage dashboard.** https://gabeayan.github.io/margin/stats/ (not linked anywhere). Opening it
   stops counting your own browser. Counts are approximate (D-020).

## Data flagged needs-verification (shown in the app)

5. **Bearing catalogue (33 SKF 60xx/62xx/63xx entries).** Values were read from SKF product pages
   (URL per entry) on 2026-12-15. Every entry is `verified: false`, and the app says so on every
   bearing check. Check each value against the current SKF catalogue before relying on it.
6. **Geometry factor J.** Digitized from Shigley 10e Fig. 14-6 (about ±0.005). Every gear bending
   check shows the flag; users can enter J from AGMA 908 or their supplier instead.
7. **Material library.** Hardness and grade assumptions (Shigley Tables A-21/A-23, AGMA Tables 3/4)
   depend on section size and heat-treat quality. Every library material carries the flag; confirm
   with the supplier.

## Known limits (by design, stated on the Methods page)

8. Screening-level only: no shaft fatigue, keys, splines, helical gears or duty cycles (see SPEC
   backlog). Bearing fit guidance was not built because it was not sourced (DECISIONS E-023).
9. Temperatures above 250 °F: AGMA gives no KT, so gear checks report "incomplete".

## Checks to repeat after changes

10. **Lighthouse.** Run on the live home page after each site change. The last run is recorded in
   PROGRESS item 72.
