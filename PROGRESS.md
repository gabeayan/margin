# PROGRESS

Acceptance checklist from SPEC.md §7. Check an item only when it passes lint, typecheck, test, build and e2e.


## Repo and process

- [x] 1. pnpm workspace with packages/engine, apps/tool, apps/site; strict TypeScript everywhere. — pnpm workspace, strict TS (noUncheckedIndexedAccess) in all three packages.
- [x] 2. Product name and feedback email live in one config file (`margin.config.json`). — `margin.config.json`; site and tool import it.
- [x] 3. ESLint + Prettier configured; `pnpm lint` passes. — ESLint 9 flat config + Prettier; clean.
- [x] 4. `pnpm typecheck` passes with strict mode. — engine, tool (tsc) and site (astro check) clean.
- [x] 5. `pnpm test` runs Vitest for the engine and app units. — 57 engine + 8 tool tests; validation cases skip when blank.
- [x] 6. `pnpm build` builds engine, tool and site together into one Pages artefact (tool under /app). — `scripts/assemble.mjs` → dist/ and dist/app/.
- [x] 7. Base path configurable through `MARGIN_BASE` for both site and tool. — vite base and astro base from MARGIN_BASE; e2e run at /margin/.
- [x] 8. docs/references and docs/validation ignored by git; never in history. — .gitignore covers both; history checked before push.
- [x] 9. SPEC.md, CLAUDE.md, PROGRESS.md, DECISIONS.md, docs/OPEN_ITEMS.md present and current. — all present; OPEN_ITEMS added.

## Engine — shared

- [x] 10. Unit conversion module with exact definitions and tests. — `units.ts`, exact factors, round-trip tests.
- [x] 11. CheckResult type with status, headline, margin, working, assumptions, flags, fixes, why. — `result.ts`; every check returns it.
- [x] 12. Status rule implemented and tested (pass / marginal / fail / incomplete). — `statusFor` + tests (D-006).
- [x] 13. Design model types, defaults, validation with plain-language messages. — `design.ts` types, defaults, `validateDesign` messages.
- [x] 14. Example design bundled and labelled `isExample: true` with illustration values. — `exampleDesign()`; UI tag "Example · illustration values" (D-013).
- [x] 15. JSON schema version + import validation rejects malformed designs without throwing. — `importDesign` never throws; tested with malformed input.

## Engine — drivetrain

- [x] 16. Shaft torque and speed at CVT low and high, including belt and mesh efficiencies. — `solveCase`; recompute D1–D3 agree.
- [x] 17. Wheel torque, wheel speed, vehicle speed, tractive force. — axle torque, wheel speed, vehicle speed, tractive force.
- [x] 18. Optional torque curve: uses curve maximum torque and its speed. — curve maximum used; optional table in Drivetrain step.
- [x] 19. Design load case output consumed by gear and bearing modules. — `DrivetrainResult.design` feeds gears and bearings (E-020).
- [x] 20. Tests against a hand-worked case with source noted. — hand case in drivetrain.test.ts.

## Engine — gears

- [x] 21. Pitch diameter from module or diametral pitch; tangential and radial load. — module or Pd input; Wt, Wr (AGMA Eq. 18).
- [x] 22. Kv (AGMA Eqs. 21–24) with vt max warning; tested against Shigley Ex. 14-4. — Eqs. 21–24, vt max flag; Ex. 14-4 within 5e-4.
- [x] 23. Ko from Shigley Fig. 14-17 table or user value. — Fig. 14-17 table or override (E-011).
- [x] 24. Ks unity (AGMA 20.2) or Lewis form (Shigley §14-10) with Table 14-2 interpolation. — unity default, Lewis option (E-004).
- [x] 25. Km = Cmf (AGMA Eqs. 37–42) with Cpf, Cpm, Cma, Ce, Cmc; tested. — each sub-factor its own function, tested.
- [x] 26. KB from backup ratio (AGMA Eq. 17, Shigley Eq. 14-40). — `rimThicknessFactor`.
- [x] 27. J from digitized Shigley Fig. 14-6, flagged needs-verification; override allowed. — digitized table, flag shown, override field (E-001).
- [x] 28. I from Shigley Eq. 14-23 (spur, mN = 1). — `geometryFactorI`.
- [x] 29. Cp from AGMA Eq. 31. — `elasticCoefficient`.
- [x] 30. YN, ZN from AGMA Figs. 17–18 equations incl. hardness interpolation and cut-offs. — E-007 curves, HB interpolation, cut-offs.
- [x] 31. KR from AGMA Table 11; KT per cl. 19. — Table 11 values only (E-005); KT incomplete above 250 °F.
- [x] 32. CH per AGMA Eqs. 32–35. — Eqs. 32–35 (E-008).
- [x] 33. sat, sac from AGMA Figs. 8–9 / Tables 3–4; material library with sources. — library with source per entry (E-010).
- [x] 34. Bending and contact stress and SF/SH for pinion and gear; reproduces Shigley Ex. 14-4. — Ex. 14-4 reproduced within 1 % (test + recompute G1).
- [x] 35. Fix: minimum face width for target SF and SH (respects F/d ≤ 2). — bisection, F ≤ 2d, rounded up.
- [x] 36. Fix: harder material / heat treatment options with predicted results. — first harder library material that passes, with predicted SF/SH.
- [x] 37. Fix: coarser standard module / diametral pitch (Shigley Table 13-2) with predicted result. — next coarser Table 13-2 size with predicted result.

## Engine — bearings

- [x] 38. Two-plane shaft statics with overhung loads; tested against hand case. — `solveReactions`, tested.
- [x] 39. Gear mesh force vectors from mesh angle and rotation direction. — `meshForces` from mesh angle and rotation.
- [x] 40. Equivalent load with Table 11-1 interpolation; reproduces Shigley Ex. 11-4. — Ex. 11-4 reproduced (Fe 890.9 lbf).
- [x] 41. L10 life in hours; reliability adjustment reproduces Shigley Ex. 11-3. — Ex. 11-3 reproduced (Eq. 11-10) plus exact Eq. 11-9.
- [x] 42. Static P0 and C0/P0. — MH 27e P0, C0/P0 check (E-016, E-021).
- [x] 43. Bearing library (SKF 60xx/62xx/63xx) with URL per entry and `verified: false`. — 33 SKF bearings, URL each, verified: false.
- [x] 44. Fix: smallest bearings meeting target life that fit the seat diameter. — `suggestBearings`: same bore first, then larger with seat patch.
- [x] 45. Limiting-speed warning from catalog data. — flag when shaft speed exceeds catalogue limiting speed.
- [x] 46. Validation test against docs/validation/baja-gearbox.md, skipping cleanly when blank/absent. — validation.test.ts skips cleanly (file blank).

## App

- [x] 47. Distinct visual system decided up front; light and dark themes. — D-007, shared tokens, light + dark.
- [x] 48. Three-step guided flow + Review page; free navigation; keyboard accessible. — Drivetrain → Gears → Shafts & bearings → Review; free nav.
- [x] 49. Load example button; example clearly labelled. — header button; example tag.
- [x] 50. SVG schematic with shafts, gears, bearings, load arrows with magnitudes and status colours. — not to scale (D-008); arrows with magnitudes; status colour + icon.
- [x] 51. Click a bearing → select; dropdown swaps from library; results update < 100 ms. — click/Enter selects; dropdown swaps; engine < 100 ms (unit test).
- [x] 52. Headline card with margin bar for every check. — CheckCard headline + margin bar.
- [x] 53. Show the math panel: equation, substituted values, assumptions, source. — equation, substitution, result, source per line.
- [x] 54. Why this matters note on every check. — "Why this matters" on every check.
- [x] 55. Fix options (2–4) with predicted results; one click applies. — 2–4 fixes, one-click apply (e2e).
- [x] 56. Undo and redo for every change (buttons + Ctrl/Cmd+Z, Shift+Ctrl/Cmd+Z). — buttons + shortcuts; e2e covers undo/redo.
- [x] 57. Needs-verification flags visible where they affect results. — flags shown on affected checks.
- [x] 58. Metric/imperial toggle + per-field unit override; mixed units correct. — global toggle + per-field override (e2e).
- [x] 59. Designs autosave; create, duplicate, rename, delete. — 250 ms debounced autosave; designs page.
- [x] 60. Compare two designs side by side. — Compare page (e2e).
- [x] 61. Export and import JSON. — export/import with validation (e2e).
- [x] 62. Print stylesheet produces a calculation report. — Report page + print stylesheet (e2e).
- [x] 63. Validation with plain-language errors; bad input never crashes (error boundary). — plain-language field errors; error boundary (e2e).
- [x] 64. WCAG AA contrast, labelled inputs, visible focus. — labelled inputs, focus ring, AA palette; checked in final review.

## Website

- [x] 65. Home: hero, problem scenarios, three modules with real screenshots, fail-then-fix walkthrough, trust section, FAQ, closing CTA; states free / no account / no paywall. — all sections; walkthrough numbers computed from the engine at build.
- [x] 66. Methods page: per module equations and sources by clause; limitations; screening-level statement. — per-module equations and clauses; screening-level statement.
- [x] 67. Feedback page: what feedback helps; mailto from FEEDBACK_EMAIL (hidden when empty). — mailto hidden while FEEDBACK_EMAIL empty (OPEN_ITEMS 1).
- [x] 68. No fabricated testimonials, counts, logos, awards or validation claims. — `pnpm scan` clean.
- [x] 69. `pnpm site:screenshots` captures real app screenshots in light and dark. — `scripts/screenshots.mjs`, light + dark.
- [x] 70. Responsive 360–1920 px; semantic HTML; alt text; visible focus. — e2e checks 360–1920 px overflow.
- [x] 71. SEO: titles, meta descriptions, Open Graph image, sitemap, robots.txt. — titles, descriptions, OG image, sitemap, robots (e2e).
- [x] 72. Lighthouse ≥ 95 in all four categories on the home page. — live 2026-12-15: 100/100/100/100 home and tool, mobile and desktop.

## Testing and deployment

- [x] 73. Playwright: load example, failing bearing, swap → pass. — e2e.
- [x] 74. Playwright: apply suggested gear fix. — e2e.
- [x] 75. Playwright: toggle units. — e2e.
- [x] 76. Playwright: save and reload a design. — e2e.
- [x] 77. Playwright: compare two designs. — e2e.
- [x] 78. Playwright: print report. — e2e.
- [x] 79. Playwright: site links and open-tool button. — e2e site.spec.ts.
- [x] 80. GitHub Actions CI runs lint, typecheck, test, build, e2e. — `.github/workflows/ci.yml`.
- [x] 81. Public repo `margin`, GitHub Pages via Actions; workflow green. — github.com/gabeayan/margin; Pages via Actions; CI green.
- [x] 82. Playwright suite passes against the live URL. — 15/15 against https://gabeayan.github.io/margin/.
- [x] 83. References not in repo or history; no standards text public. — `git log --all --name-only` has no PDFs, references or validation files.
- [x] 84. Independent recompute script agrees with engine (3 gear, 3 bearing, 3 drivetrain cases). — `pnpm recompute`: 44 values agree.
- [x] 85. Repo and live site free of TODO/FIXME/lorem/placeholder/fake claims (or listed in OPEN_ITEMS). — `pnpm scan` clean.

## v1.1 (user requests, 2026-12-15)

- [x] 86. Gearbox ratio entry by ratio or tooth counts; doubled final drive warning — D-018, e2e.
- [x] 87. Imported and duplicated designs are never examples; Open works on every row; label removable — D-022, unit + e2e.
- [x] 88. Feedback form on the site and in the tool, sends directly, optional reply email — D-019, e2e (endpoint mocked).
- [x] 89. Anonymous usage counts and `stats/` dashboard — D-020, unit + e2e (API mocked).
- [x] 90. First-run tour with Skip, replayable — D-021, e2e.
- [x] 91. Shorter home page; v1 tagged `v1.0-before-redesign` — D-023.

