# PROGRESS

Acceptance checklist from SPEC.md §7. Check an item only when it passes lint, typecheck, test, build and e2e.


## Repo and process

- [ ] 1. pnpm workspace with packages/engine, apps/tool, apps/site; strict TypeScript everywhere.
- [ ] 2. Product name and feedback email live in one config file (`margin.config.json`).
- [ ] 3. ESLint + Prettier configured; `pnpm lint` passes.
- [ ] 4. `pnpm typecheck` passes with strict mode.
- [ ] 5. `pnpm test` runs Vitest for the engine and app units.
- [ ] 6. `pnpm build` builds engine, tool and site together into one Pages artefact (tool under /app).
- [ ] 7. Base path configurable through `MARGIN_BASE` for both site and tool.
- [ ] 8. docs/references and docs/validation ignored by git; never in history.
- [ ] 9. SPEC.md, CLAUDE.md, PROGRESS.md, DECISIONS.md, docs/OPEN_ITEMS.md present and current.

## Engine — shared

- [ ] 10. Unit conversion module with exact definitions and tests.
- [ ] 11. CheckResult type with status, headline, margin, working, assumptions, flags, fixes, why.
- [ ] 12. Status rule implemented and tested (pass / marginal / fail / incomplete).
- [ ] 13. Design model types, defaults, validation with plain-language messages.
- [ ] 14. Example design bundled and labelled `isExample: true` with illustration values.
- [ ] 15. JSON schema version + import validation rejects malformed designs without throwing.

## Engine — drivetrain

- [ ] 16. Shaft torque and speed at CVT low and high, including belt and mesh efficiencies.
- [ ] 17. Wheel torque, wheel speed, vehicle speed, tractive force.
- [ ] 18. Optional torque curve: uses curve maximum torque and its speed.
- [ ] 19. Design load case output consumed by gear and bearing modules.
- [ ] 20. Tests against a hand-worked case with source noted.

## Engine — gears

- [ ] 21. Pitch diameter from module or diametral pitch; tangential and radial load.
- [ ] 22. Kv (AGMA Eqs. 21–24) with vt max warning; tested against Shigley Ex. 14-4.
- [ ] 23. Ko from Shigley Fig. 14-17 table or user value.
- [ ] 24. Ks unity (AGMA 20.2) or Lewis form (Shigley §14-10) with Table 14-2 interpolation.
- [ ] 25. Km = Cmf (AGMA Eqs. 37–42) with Cpf, Cpm, Cma, Ce, Cmc; tested.
- [ ] 26. KB from backup ratio (AGMA Eq. 17, Shigley Eq. 14-40).
- [ ] 27. J from digitized Shigley Fig. 14-6, flagged needs-verification; override allowed.
- [ ] 28. I from Shigley Eq. 14-23 (spur, mN = 1).
- [ ] 29. Cp from AGMA Eq. 31.
- [ ] 30. YN, ZN from AGMA Figs. 17–18 equations incl. hardness interpolation and cut-offs.
- [ ] 31. KR from AGMA Table 11; KT per cl. 19.
- [ ] 32. CH per AGMA Eqs. 32–35.
- [ ] 33. sat, sac from AGMA Figs. 8–9 / Tables 3–4; material library with sources.
- [ ] 34. Bending and contact stress and SF/SH for pinion and gear; reproduces Shigley Ex. 14-4.
- [ ] 35. Fix: minimum face width for target SF and SH (respects F/d ≤ 2).
- [ ] 36. Fix: harder material / heat treatment options with predicted results.
- [ ] 37. Fix: coarser standard module / diametral pitch (Shigley Table 13-2) with predicted result.

## Engine — bearings

- [ ] 38. Two-plane shaft statics with overhung loads; tested against hand case.
- [ ] 39. Gear mesh force vectors from mesh angle and rotation direction.
- [ ] 40. Equivalent load with Table 11-1 interpolation; reproduces Shigley Ex. 11-4.
- [ ] 41. L10 life in hours; reliability adjustment reproduces Shigley Ex. 11-3.
- [ ] 42. Static P0 and C0/P0.
- [ ] 43. Bearing library (SKF 60xx/62xx/63xx) with URL per entry and `verified: false`.
- [ ] 44. Fix: smallest bearings meeting target life that fit the seat diameter.
- [ ] 45. Limiting-speed warning from catalog data.
- [ ] 46. Validation test against docs/validation/baja-gearbox.md, skipping cleanly when blank/absent.

## App

- [ ] 47. Distinct visual system decided up front; light and dark themes.
- [ ] 48. Three-step guided flow + Review page; free navigation; keyboard accessible.
- [ ] 49. Load example button; example clearly labelled.
- [ ] 50. SVG schematic with shafts, gears, bearings, load arrows with magnitudes and status colours.
- [ ] 51. Click a bearing → select; dropdown swaps from library; results update < 100 ms.
- [ ] 52. Headline card with margin bar for every check.
- [ ] 53. Show the math panel: equation, substituted values, assumptions, source.
- [ ] 54. Why this matters note on every check.
- [ ] 55. Fix options (2–4) with predicted results; one click applies.
- [ ] 56. Undo and redo for every change (buttons + Ctrl/Cmd+Z, Shift+Ctrl/Cmd+Z).
- [ ] 57. Needs-verification flags visible where they affect results.
- [ ] 58. Metric/imperial toggle + per-field unit override; mixed units correct.
- [ ] 59. Designs autosave; create, duplicate, rename, delete.
- [ ] 60. Compare two designs side by side.
- [ ] 61. Export and import JSON.
- [ ] 62. Print stylesheet produces a calculation report.
- [ ] 63. Validation with plain-language errors; bad input never crashes (error boundary).
- [ ] 64. WCAG AA contrast, labelled inputs, visible focus.

## Website

- [ ] 65. Home: hero, problem scenarios, three modules with real screenshots, fail-then-fix walkthrough, trust section, FAQ, closing CTA; states free / no account / no paywall.
- [ ] 66. Methods page: per module equations and sources by clause; limitations; screening-level statement.
- [ ] 67. Feedback page: what feedback helps; mailto from FEEDBACK_EMAIL (hidden when empty).
- [ ] 68. No fabricated testimonials, counts, logos, awards or validation claims.
- [ ] 69. `pnpm site:screenshots` captures real app screenshots in light and dark.
- [ ] 70. Responsive 360–1920 px; semantic HTML; alt text; visible focus.
- [ ] 71. SEO: titles, meta descriptions, Open Graph image, sitemap, robots.txt.
- [ ] 72. Lighthouse ≥ 95 in all four categories on the home page.

## Testing and deployment

- [ ] 73. Playwright: load example, failing bearing, swap → pass.
- [ ] 74. Playwright: apply suggested gear fix.
- [ ] 75. Playwright: toggle units.
- [ ] 76. Playwright: save and reload a design.
- [ ] 77. Playwright: compare two designs.
- [ ] 78. Playwright: print report.
- [ ] 79. Playwright: site links and open-tool button.
- [ ] 80. GitHub Actions CI runs lint, typecheck, test, build, e2e.
- [ ] 81. Public repo `margin`, GitHub Pages via Actions; workflow green.
- [ ] 82. Playwright suite passes against the live URL.
- [ ] 83. References not in repo or history; no standards text public.
- [ ] 84. Independent recompute script agrees with engine (3 gear, 3 bearing, 3 drivetrain cases).
- [ ] 85. Repo and live site free of TODO/FIXME/lorem/placeholder/fake claims (or listed in OPEN_ITEMS).
