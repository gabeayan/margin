# CLAUDE.md — working on Margin

## Commands
- `pnpm install` — install the workspace
- `pnpm lint` — ESLint + Prettier check
- `pnpm typecheck` — strict `tsc --noEmit` for every package
- `pnpm test` — Vitest (engine + tool units)
- `pnpm build` — engine, tool and site into `dist/` (site at `/`, tool at `/app/`); honours `MARGIN_BASE`
- `pnpm e2e` — Playwright against a local preview of `dist/` (set `E2E_BASE_URL` to test a live URL)
- `pnpm site:screenshots` — capture real tool screenshots (light + dark) into `apps/site/public/screenshots`
- `pnpm recompute` — independent recomputation of 9 reference cases vs the engine
- `pnpm scan` — search for TODO/FIXME/lorem/placeholder/fabricated-claim patterns

## Layout
- `packages/engine` — all equations. Pure TypeScript, no DOM, no React.
- `apps/tool` — React + Vite SPA. Imports `@margin/engine`.
- `apps/site` — Astro static site.
- `margin.config.json` — product name, feedback email, repo URL. Read it; never hard-code the name.

## Engineering rules (non-negotiable)
1. Never invent engineering data. Every constant, factor, material property and bearing rating
   carries a `source` string (document + clause/table/equation) or `needsVerification: true`.
2. SI inside the engine (m, N, N·m, Pa, rad/s, W). Convert only at the UI edge. Equations
   published in US units convert inside the function and say so in the doc comment.
3. One AGMA factor = one small exported function with JSDoc giving equation, units and clause.
4. Every engine function has a Vitest test against a hand-worked case; the test names the
   source of the case (e.g. "Shigley 10e Ex. 14-4").
5. Every check returns a `CheckResult` (status, headline, margin, working, assumptions, flags,
   fixes, why). Fixes carry a design patch and a predicted result computed by re-running the engine.
6. AGMA 2001-D04 wins when sources disagree. Record the disagreement in DECISIONS.md.
7. Never commit anything from `docs/references` or `docs/validation`; never paste standards text.

## Conventions
- TypeScript strict, ES modules, named exports. No `any` without a comment.
- File names kebab-case; React components PascalCase.
- Prettier defaults (100 cols, single quotes, trailing commas).
- Commit messages: imperative, one topic, reference checklist item numbers.

## Definition of done (per checklist item)
- Implemented with tests.
- `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm e2e` all pass.
- PROGRESS.md item checked with a one-line note.
- Decision recorded in DECISIONS.md if anything was chosen rather than sourced.
