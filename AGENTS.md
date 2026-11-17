# Loom

Loom is a design kit for agents built on [eve](https://eve.dev): chat, tool and interaction components with their own visual identity, installed as source through a shadcn-compatible registry (`npx shadcn add @loom/<item>`). This repo holds the registry, the landing site and the docs.

## Layout

- `registry/` — kit source. `registry.json` lists the items; files under `src/` sit where they land in a user's app (`@/lib/loom/...`, `@/components/loom/...`), so imports need no rewriting. `pnpm registry:build` writes the item JSON to `web/public/r/` (committed; CI fails if stale).
- Typecheck the kit without installing its libraries: download their tarballs outside the repo, copy `registry/src` next to them, and run `web`'s `tsc` (see `specs/architecture.md`).
- No package dependencies in `registry/`: items declare their npm deps in `registry.json`, which install in the user's app.
- `web/` — Next.js landing site. Rewrites `/docs/*` to the docs app.
- `docs/` — Blume docs site served under `/docs` (`deployment.base`), content in `docs/content/`.
- `.github/workflows/ci.yml` — CI builds docs and web.
- `specs/` — local only (gitignored). Read `specs/overview.md`, `specs/architecture.md`, and `specs/decisions.md` before design changes. Log new decisions in `specs/decisions.md`.

## Workflow

- Work is tracked in GitHub issues. The pinned tracking issue (#19) links every issue; add new issues to it.
- Start from an issue, work on a `feat/*` branch (one branch can close several issues), open a PR that closes them (`Closes #n`), then tick the box in the tracking issue.
- Commits are authored by the repo owner only. No co-author trailers.

## Commands

`make` lists common tasks. Or run from the repo root with pnpm:

- `pnpm dev` — web (http://localhost:3000) and docs together
- `pnpm dev:web`, `pnpm dev:docs` — one at a time
- `pnpm build`

## Conventions

- Components take plain props. Only the eve adapter imports `eve`.
- Components read only from design tokens; no hard-coded colors, radii or durations.
- Interactive widgets are keyboard-operable with correct ARIA; use `@ui-sdk/*` behaviors for the hard ones.
- Marketing copy never names competitors.
- The web app styles itself with Blume-matching tokens in `web/app/globals.css` so the landing page and `/docs` look like one site.
