# HANDOFF — state at pause (2026-12-15)

## Done
- Preflight passed: `gh` logged in as gabeayan (the sandbox blocks keychain access, so run `gh` outside the sandbox); node 24, pnpm 9.15.9 (installed globally), git.
- Reference PDFs moved to `docs/references/` (git-ignored, along with `docs/validation/`). Core: `AGMA 2001-D04.pdf`, `ME 361 Design of Machine Components 10th Edition.pdf` (= Shigley 10e). Cross-check: Dudley 2e, `gear_design_tablet.pdf`. Also present: Machinery's Handbook 27e.
- Written: SPEC.md (architecture, data model, 85-item checklist), CLAUDE.md, PROGRESS.md (all unchecked), DECISIONS.md (E-001…E-020, including AGMA vs Shigley disagreements), margin.config.json, root package.json, pnpm-workspace.yaml, tsconfig.base.json, prettier config.
- `git init` done (main branch). Nothing has been pushed and no GitHub repo exists yet.
- SKF bearing data for 33 bearings collected → `packages/engine/src/data/skf-raw.tsv`. Source URL pattern: `https://www.skf.com/group/products/rolling-bearings/ball-bearings/deep-groove-ball-bearings/productid-<designation>`. The pages need JavaScript, so a plain fetch returns nothing; use a real browser. Mark every entry `verified: false`.

## Not started
Engine code, tests, tool app, site, e2e, CI, deploy (PROGRESS items 1–85). `docs/validation/baja-gearbox.md` (the user's own numbers) is still to be created with blank fields; its test must skip cleanly.

## Where the equations are (text extraction: `pdftotext` without `-layout` reads AGMA in the right order)
- **AGMA 2001-D04:** Eq 1 (sc), Eq 10 (st), Eqs 4/13 (allowables), Eq 18 (Wt), Eqs 21–24 (Kv with Av; vt in ft/min), cl. 9 Ko (no values), Eq 31 Cp, cl. 13 Cf, Eqs 32–35 CH, Eqs 37–42 Km = Cmf (Cpf in inches: F/(10d) − 0.025 for F ≤ 1; F/(10d) − 0.0375 + 0.0125F for 1 < F ≤ 17; use 0.05 minimum for F/(10d); Cpm 1.0 / 1.1 at S1/S 0.175; Cma Table 2: open 0.247/0.0167/−0.765e-4, commercial 0.127/0.0158/−1.093e-4, precision 0.0675/0.0128/−0.926e-4, extra-precision 0.0380/0.0102/−0.822e-4; Ce 0.8 or 1; Cmc 0.8 or 1), Eq 17 mB, Fig 8 sac = 322HB + 29 100 (gr1) / 349HB + 34 300 (gr2) psi, Fig 9 sat = 77.3HB + 12 800 / 102HB + 16 400 psi, Tables 3/4 carburized sac 180k/225k/275k and sat 55k/65k/75k psi (58–64 HRC, Table 9), Eq 48 N = 60Lnq, Figs 17/18 (PDF page 45: ZN constant below 1e4, YN constant below 1e3, YN material curves meet at 3e6 with YN = 1.04), Table 11 KR, cl. 19 KT, cl. 20 Ks = 1.
- **Shigley 10e:** Eq 13-36 Wt; Table 13-2 preferred modules / diametral pitches; Table 14-2 Lewis Y; Fig 14-6 J (book p. 745 = PDF page 768); Eq 14-23 I; Eq 14-40 KB; §14-10 Ks Lewis formula; Fig 14-17 Ko table; Eqs 14-41/42 SF and SH; **Ex 14-4 = gear test case** (17T/52T, Pd 10, F 1.5 in, 4 hp at 1800 rpm, Qv 6 → Av 11, 240/200 HB grade 1, R 0.9, N 1e8; answers SF_P 5.62, SF_G 6.82, SH_P 1.69, SH_G 1.52). Ch 11: Eq 11-3 life, Eq 11-9 reliability (x0 0.02, θ−x0 4.439, b 1.483), Eq 11-12 and Table 11-1 (X2 0.56; Fa/C0 → e, Y2), Tables 11-4/11-5; **Ex 11-3 and Ex 11-4 = bearing test cases** (Ex 11-4: Fe = 890.8 lbf, l10 = 16 150 h).
- **Machinery's Handbook 27e p. 2322:** static load P0 = max(0.6Fr + 0.5Fa, Fr) (Eqs 24–25, Table 36).

## Digitized Shigley Fig 14-6 J (20° full depth, highest point of single-tooth contact; flag needs-verification, about ±0.005)
Columns are the mating gear's tooth count: 1000, 170, 85, 50, 35, 25, 17.
```
N    1000  170   85    50    35    25    17
19   .338  .334  .330  .323  .319  .313  .306
20   .345  .341  .337  .330  .326  .319  .312
21   .353  .349  .344  .337  .332  .325  .318
22   .360  .355  .350  .343  .338  .331  .324
24   .373  .368  .362  .354  .348  .341  .333
26   .384  .379  .372  .365  .358  .350  .342
28   .394  .389  .381  .373  .366  .357  .350
30   .403  .397  .389  .381  .373  .364  .356
35   .422  .415  .405  .397  .388  .379  .370
40   .436  .428  .418  .409  .400  .390  .380
45   .448  .439  .428  .419  .409  .398  .388
50   .457  .448  .436  .427  .416  .405  .395
60   .472  .462  .448  .439  .427  .416  .405
80   .490  .479  .465  .454  .441  .430  .417
100  .501  .490  .475  .464  .450  .438  .425
125  .510  .498  .483  .471  .457  .445  .431
150  .516  .504  .488  .476  .461  .449  .435
200  .524  .511  .495  .483  .467  .455  .440
275  .530  .517  .500  .488  .472  .460  .445
400  .535  .522  .505  .492  .476  .464  .448
1000 .542  .529  .511  .498  .481  .469  .453
```
Below the single-contact curves, one curve for any mate: N = 12: 0.21, 13: 0.219, 14: 0.233, 15: 0.251, 16: 0.271, 17: 0.294. Interpolate linearly in 1/N; N = 18 lies between 17 and 19.
Check against Ex 14-4: J for 17T = 0.30; J for 52T with a 17T mate = 0.397 (the book reads 0.40).

## Next steps
Follow the loop in the original prompt, starting with PROGRESS item 1: scaffold packages/engine (vitest), then the engine modules with tests, then the tool, site, e2e, CI and deploy.
