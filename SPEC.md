# Margin — Product Specification (v1)

Margin is a free, browser-only design review tool for engineering students. It guides a user
through the checks a spur-gear reduction gearbox needs (drivetrain loads, AGMA gear stress,
bearing life), shows every result with its math and source, and when a check fails it shows
what failed, by how much, and ranked fixes with predicted results. No account, no paywall,
no backend.

v1 scope: a spur-gear reduction gearbox fed by a CVT (Baja SAE style drivetrain). Exactly
three modules:

1. Drivetrain torque and speed
2. Spur gear stress per ANSI/AGMA 2001-D04
3. Bearing loads and life

Results are screening-level. They do not replace FEA, testing or engineering review.

---

## 1. Architecture

```
margin/                         pnpm workspace
├── margin.config.json          product name, feedback email, base paths (single source)
├── packages/engine             pure TypeScript calculation library (no UI imports)
│   ├── src/units.ts            SI <-> US conversions (exact definitions)
│   ├── src/result.ts           CheckResult / Working / Fix types
│   ├── src/drivetrain/         module 1
│   ├── src/gear/               module 2 (one file per AGMA factor group)
│   ├── src/bearing/            module 3 (statics, equivalent load, life)
│   ├── src/data/               materials, bearings, J chart (each entry sourced)
│   ├── src/design.ts           Design data model, validation, example design
│   └── src/evaluate.ts         runs every module and returns all results
├── apps/tool                   React + Vite SPA, served under <base>/app/
├── apps/site                   Astro static marketing site, served at <base>/
├── e2e/                        Playwright tests (tool + site, local or live URL)
├── scripts/                    screenshots, independent recompute, scans
└── .github/workflows           CI (lint, typecheck, test, build, e2e) + Pages deploy
```

- The engine is the only place equations live. The app and the site import results, never
  re-implement math.
- All internal values are SI (m, N, N·m, Pa, rad/s, W, s). Unit conversion happens only in
  the app at the input/output edge. AGMA equations published in US units are evaluated by
  converting inside the factor function, with the conversion documented.
- Base path: `MARGIN_BASE` env var (default `/`). Site at `${base}`, tool at `${base}app/`.

## 2. Design data model

All quantities SI. Optional fields may be `null` meaning "not entered".

```ts
Design {
  schemaVersion: 1
  id: string; name: string; createdAt: ISO; updatedAt: ISO
  isExample: boolean               // true for the bundled illustration design
  drivetrain: {
    engineTorque: N·m | null       // peak torque
    engineTorqueSpeed: rad/s | null// speed at peak torque
    engineMaxSpeed: rad/s | null   // governed speed (used at CVT high)
    torqueCurve: {speed, torque}[] // optional table; overrides peak values when present
    cvtLow: number | null          // CVT low ratio (reduction, > 1)
    cvtHigh: number | null         // CVT high ratio (overdrive allowed, < 1)
    beltEfficiency: 0..1
    stages: Stage[]                // gearbox meshes, input to output
    finalDrive: { ratio, efficiency }  // after the gearbox (1.0 if none)
    tireRadius: m | null
    loadCase: 'cvtLow' | 'cvtHigh' // which case gear + bearing checks use
  }
  stages: Stage {
    id; label
    pinionTeeth; gearTeeth
    pitch: { kind: 'module', module: m } | { kind: 'diametral', pd: 1/m }
    pressureAngle: rad (20° default)
    faceWidth: m                   // net face width
    meshEfficiency: 0..1
    meshAngle: rad                 // direction from pinion centre to gear centre (schematic + force direction)
    qualityAv: 6..12               // AGMA transmission accuracy level
    overload: { source: 'uniform'|'light'|'medium', driven: 'uniform'|'moderate'|'heavy' } | { value }
    mounting: { crowned: bool, curve: 'open'|'commercial'|'precision'|'extraPrecision',
                adjustedOrLapped: bool, s1OverS: number }
    surfaceFactorCf: number        // 1.0 unless a detrimental finish is known
    sizeFactorMode: 'unity' | 'lewis'
    pinion: GearMember; gear: GearMember
    lifeHours: h; reliability: 0.5|0.9|0.99|0.999|0.9999
    temperatureOk: bool            // ≤ 250 °F (121 °C) → KT = 1
    stressCycleCurve: 'upper' | 'lower'
  }
  GearMember { materialId; hardnessHB?; surfaceFinishRa?; backupRatio (mB) | null; jOverride | null }
  shafts: Shaft {
    id; label; index                // shaft k carries stage k pinion and stage k-1 gear
    bearingA: { position: m, designation, seatDiameter: m }
    bearingB: { ... }
    gearPositions: { [memberKey]: m }   // axial position of each gear on this shaft
    externalLoads: { label, magnitude: N, angle: rad, position: m }[]   // e.g. CVT belt
    axialLoad: N; axialBearing: 'A' | 'B'
    rotationFactorV: 1 | 1.2
    applicationFactor: number
    targetLifeHours: h; reliability: number; reliabilityAdjust: bool
  }
  targets: { bendingSF: number; contactSH: number; staticS0: number }
  units: { system: 'metric' | 'imperial'; overrides: Record<fieldKey, unitId> }
}
```

Topology: N stages ⇒ N+1 shafts. Shaft 0 is the input (CVT driven pulley). Shaft k carries
the gear of stage k−1 and the pinion of stage k. The last shaft is the output.

## 3. Modules — inputs and outputs

### 3.1 Drivetrain torque and speed
Inputs: engine peak torque and its speed, governed speed, optional torque curve, CVT low/high,
belt efficiency, stage tooth counts and mesh efficiencies, final drive ratio and efficiency,
tire radius.
Outputs, for CVT low and CVT high: torque and speed on every shaft, wheel torque, wheel speed,
vehicle speed, tractive force; plus the design load case (torque, speed, power per shaft) that
modules 2 and 3 consume.
Sources: Shigley 10e §13-13 (train value), Eq. 13-33 / 18-1 (H = Tω); efficiency guidance
Shigley §17-2, §18-2, Dudley 2e (Radzevich) Table 2.1 (external spur 97–99.5 %).

### 3.2 Spur gear stress (ANSI/AGMA 2001-D04)
Per stage, for pinion and gear: Wt (Eq. 18), Wr (Shigley Eq. 13-14 geometry), bending
stress st (Eq. 10), contact stress sc (Eq. 1), allowable numbers sat/sac (Tables 3, 4,
Figs. 8, 9), YN/ZN (Figs. 17, 18), KR (Table 11), KT (cl. 19), Ks (cl. 20 / Shigley §14-10),
Km (Eqs. 37–42), KB (Eq. 17 + Annex B / Shigley Eq. 14-40), Kv (Eqs. 21–24), Ko (cl. 9 /
Shigley Fig. 14-17 table), Cp (Eq. 31), Cf (cl. 13), CH (Eqs. 32–35), I (Shigley Eq. 14-23),
J (Shigley Fig. 14-6, digitized, flagged), safety factors SF and SH (Eqs. 4, 13 /
Shigley Eqs. 14-41, 14-42).
Fixes: minimum face width for the target, harder material/heat treatment, coarser pitch
(larger pitch diameter) — each with predicted SF/SH.

### 3.3 Bearing loads and life
Per shaft: two-bearing statics in two planes from gear tangential and radial forces plus
external loads; reaction at each bearing; equivalent dynamic load (Shigley Eq. 11-12,
Table 11-1); L10 life in hours (Eq. 11-3); optional reliability adjustment (Eq. 11-9,
Weibull x0 = 0.02, θ − x0 = 4.439, b = 1.483); static load P0 and C0/P0 (Machinery's Handbook
27e Eqs. 24–25, Table 36); limiting-speed warning. Library: SKF 60xx/62xx/63xx with catalog
URL per entry, `verified: false`.
Fixes: the smallest library bearings that meet the target life and fit the seat diameter.
Stretch: bearing fit guidance (only if sourced from the references).

## 4. Check result contract

```ts
CheckResult {
  id; module; title; subject            // e.g. "Stage 1 pinion — bending"
  status: 'pass' | 'marginal' | 'fail' | 'incomplete'
  headline: { label, value, unit, target }   // value in SI or dimensionless
  margin: number                         // (value / target) − 1 ; negative = fails
  working: Working[]                     // { label, equation, substituted, result, unit, source }
  assumptions: string[]
  flags: Flag[]                          // needs-verification items affecting this result
  fixes: Fix[]                           // ranked; each { id, title, description, patch, predicted }
  why: string                            // plain-English note for a 2nd-year student
}
```
Status rule (UX rule, not engineering data): pass if value ≥ 1.10 × target; marginal if
target ≤ value < 1.10 × target; fail if value < target; incomplete when required inputs are
missing.

## 5. UX rules

1. Precision-instrument look: restrained neutral palette, one accent, strong type, generous
   spacing. Light and dark themes.
2. Status always uses icon + word + colour (never colour alone).
3. Three steps (Drivetrain, Gears, Shafts & bearings) plus Review. Free navigation.
4. Every check: headline card, margin bar, Show the math, Why this matters.
5. Failing check: 2–4 fixes with predicted result; one click applies; undo/redo for every change.
6. Needs-verification data shows a visible flag wherever it affects a result.
7. Global metric/imperial toggle + per-field unit override; mixed units work.
8. Autosave locally; create, duplicate, rename, delete, compare, export/import JSON.
9. Print stylesheet produces a clean calculation report.
10. Bad input never crashes; plain-language validation messages.
11. Keyboard navigable, labelled for screen readers, WCAG AA contrast.
12. Bearing swap recomputes in < 100 ms.

## 6. Backlog (not built in v1)

Bearing fit guidance (E-023); helical gears; shaft fatigue; keyways; splines; stress concentrations; welded joints; idler or
reverse shafts; switchable ratios; CAD import; accounts; backend; payments; dashboards;
analytics; duty-cycle (Miner's rule) loading; tapered and cylindrical roller bearings; AGMA 908
analytical J and I; momentary overload / yield check (AGMA 16.3); scuffing and wear.

## 7. Acceptance checklist

### Repo and process
1. pnpm workspace with packages/engine, apps/tool, apps/site; strict TypeScript everywhere.
2. Product name and feedback email live in one config file (`margin.config.json`).
3. ESLint + Prettier configured; `pnpm lint` passes.
4. `pnpm typecheck` passes with strict mode.
5. `pnpm test` runs Vitest for the engine and app units.
6. `pnpm build` builds engine, tool and site together into one Pages artefact (tool under /app).
7. Base path configurable through `MARGIN_BASE` for both site and tool.
8. docs/references and docs/validation ignored by git; never in history.
9. SPEC.md, CLAUDE.md, PROGRESS.md, DECISIONS.md, docs/OPEN_ITEMS.md present and current.

### Engine — shared
10. Unit conversion module with exact definitions and tests.
11. CheckResult type with status, headline, margin, working, assumptions, flags, fixes, why.
12. Status rule implemented and tested (pass / marginal / fail / incomplete).
13. Design model types, defaults, validation with plain-language messages.
14. Example design bundled and labelled `isExample: true` with illustration values.
15. JSON schema version + import validation rejects malformed designs without throwing.

### Engine — drivetrain
16. Shaft torque and speed at CVT low and high, including belt and mesh efficiencies.
17. Wheel torque, wheel speed, vehicle speed, tractive force.
18. Optional torque curve: uses curve maximum torque and its speed.
19. Design load case output consumed by gear and bearing modules.
20. Tests against a hand-worked case with source noted.

### Engine — gears
21. Pitch diameter from module or diametral pitch; tangential and radial load.
22. Kv (AGMA Eqs. 21–24) with vt max warning; tested against Shigley Ex. 14-4.
23. Ko from Shigley Fig. 14-17 table or user value.
24. Ks unity (AGMA 20.2) or Lewis form (Shigley §14-10) with Table 14-2 interpolation.
25. Km = Cmf (AGMA Eqs. 37–42) with Cpf, Cpm, Cma, Ce, Cmc; tested.
26. KB from backup ratio (AGMA Eq. 17, Shigley Eq. 14-40).
27. J from digitized Shigley Fig. 14-6, flagged needs-verification; override allowed.
28. I from Shigley Eq. 14-23 (spur, mN = 1).
29. Cp from AGMA Eq. 31.
30. YN, ZN from AGMA Figs. 17–18 equations incl. hardness interpolation and cut-offs.
31. KR from AGMA Table 11; KT per cl. 19.
32. CH per AGMA Eqs. 32–35.
33. sat, sac from AGMA Figs. 8–9 / Tables 3–4; material library with sources.
34. Bending and contact stress and SF/SH for pinion and gear; reproduces Shigley Ex. 14-4.
35. Fix: minimum face width for target SF and SH (respects F/d ≤ 2).
36. Fix: harder material / heat treatment options with predicted results.
37. Fix: coarser standard module / diametral pitch (Shigley Table 13-2) with predicted result.

### Engine — bearings
38. Two-plane shaft statics with overhung loads; tested against hand case.
39. Gear mesh force vectors from mesh angle and rotation direction.
40. Equivalent load with Table 11-1 interpolation; reproduces Shigley Ex. 11-4.
41. L10 life in hours; reliability adjustment reproduces Shigley Ex. 11-3.
42. Static P0 and C0/P0.
43. Bearing library (SKF 60xx/62xx/63xx) with URL per entry and `verified: false`.
44. Fix: smallest bearings meeting target life that fit the seat diameter.
45. Limiting-speed warning from catalog data.
46. Validation test against docs/validation/baja-gearbox.md, skipping cleanly when blank/absent.

### App
47. Distinct visual system decided up front; light and dark themes.
48. Three-step guided flow + Review page; free navigation; keyboard accessible.
49. Load example button; example clearly labelled.
50. SVG schematic with shafts, gears, bearings, load arrows with magnitudes and status colours.
51. Click a bearing → select; dropdown swaps from library; results update < 100 ms.
52. Headline card with margin bar for every check.
53. Show the math panel: equation, substituted values, assumptions, source.
54. Why this matters note on every check.
55. Fix options (2–4) with predicted results; one click applies.
56. Undo and redo for every change (buttons + Ctrl/Cmd+Z, Shift+Ctrl/Cmd+Z).
57. Needs-verification flags visible where they affect results.
58. Metric/imperial toggle + per-field unit override; mixed units correct.
59. Designs autosave; create, duplicate, rename, delete.
60. Compare two designs side by side.
61. Export and import JSON.
62. Print stylesheet produces a calculation report.
63. Validation with plain-language errors; bad input never crashes (error boundary).
64. WCAG AA contrast, labelled inputs, visible focus.

### Website
65. Home: hero, problem scenarios, three modules with real screenshots, fail-then-fix walkthrough,
    trust section, FAQ, closing CTA; states free / no account / no paywall.
66. Methods page: per module equations and sources by clause; limitations; screening-level statement.
67. Feedback page: what feedback helps; mailto from FEEDBACK_EMAIL (hidden when empty).
68. No fabricated testimonials, counts, logos, awards or validation claims.
69. `pnpm site:screenshots` captures real app screenshots in light and dark.
70. Responsive 360–1920 px; semantic HTML; alt text; visible focus.
71. SEO: titles, meta descriptions, Open Graph image, sitemap, robots.txt.
72. Lighthouse ≥ 95 in all four categories on the home page.

### Testing and deployment
73. Playwright: load example, failing bearing, swap → pass.
74. Playwright: apply suggested gear fix.
75. Playwright: toggle units.
76. Playwright: save and reload a design.
77. Playwright: compare two designs.
78. Playwright: print report.
79. Playwright: site links and open-tool button.
80. GitHub Actions CI runs lint, typecheck, test, build, e2e.
81. Public repo `margin`, GitHub Pages via Actions; workflow green.
82. Playwright suite passes against the live URL.
83. References not in repo or history; no standards text public.
84. Independent recompute script agrees with engine (3 gear, 3 bearing, 3 drivetrain cases).
85. Repo and live site free of TODO/FIXME/lorem/placeholder/fake claims (or listed in OPEN_ITEMS).
