# Margin

Gearbox design checks that show their work. A free, browser-only tool that walks engineering
students through the checks a CVT-fed spur-gear reduction needs (Baja SAE style): drivetrain loads,
AGMA 2001-D04 gear stress, and bearing loads and life. Each check shows what failed, by how much,
the full working with sources, and fixes with predicted results.

No account, no paywall, nothing uploaded. Designs stay in your browser.

- Site: https://gabeayan.github.io/margin/
- Tool: https://gabeayan.github.io/margin/app/

Results are screening-level. They are not a replacement for FEA, testing or engineering review.

## Develop

Requires Node 20+ and pnpm 9.

```sh
pnpm install
pnpm lint && pnpm typecheck && pnpm test   # engine and tool units
pnpm build                                 # dist/ (site at /, tool at /app/); honours MARGIN_BASE
pnpm e2e                                   # Playwright against a local preview of dist/
pnpm recompute                             # independent recomputation of 9 reference cases
pnpm scan                                  # TODO / placeholder / fabricated-claim scan
```

Build for GitHub Pages locally with `MARGIN_BASE=/margin/ pnpm build`, then run the e2e suite with
the same `MARGIN_BASE`. `E2E_BASE_URL=https://gabeayan.github.io/margin/ pnpm e2e` tests the live
site.

## Layout

- `packages/engine`: every equation, pure TypeScript, SI units, Vitest tests against textbook cases.
- `apps/tool`: React + Vite single-page app.
- `apps/site`: Astro static site (home, methods, feedback).
- `SPEC.md` (scope and acceptance checklist), `PROGRESS.md`, `DECISIONS.md`, `docs/OPEN_ITEMS.md`.

## Sources

Equations follow ANSI/AGMA 2001-D04 and Shigley's Mechanical Engineering Design, 10th ed. Each
function and each "Show the math" line names its equation, table or clause. Where the two
disagree, AGMA wins and the difference is recorded in `DECISIONS.md`. The reference documents are
not in this repository.
