# Loom

Loom is a full-stack TypeScript framework for building AI agents on the AI SDK. This repo holds the landing site, the docs, and (soon) the framework packages.

## Layout

- `web/` — Next.js 16 landing site. Rewrites `/docs/*` to the docs app.
- `docs/` — Blume docs site served under `/docs` (`deployment.base`), content in `docs/content/`.
- `examples/next/` — example app: two agents (Anthropic, Google). Keys go in `examples/next/.env.local` (see `.env.example`). `pnpm dev:example` → http://localhost:3001
- `packages/useloom/` — the framework (published to npm as `useloom`). `templates/next` is the starter `loom create` copies; it is a workspace project (`loom-starter`) so CI builds it. Keep it minimal and working.
- `.github/workflows/ci.yml` — CI: framework checks, app builds, and `loom create` per provider against the packed local package.
- `.changeset/` — release notes. Add a changeset (`pnpm changeset`) for any user-facing change to `useloom`.
- `specs/` — local only (gitignored), includes `tracker.md` (scoped work items with checkboxes). Read `specs/overview.md`, `specs/architecture.md`, and `specs/decisions.md` before making design changes. Log new decisions in `specs/decisions.md`.

## Commands

`make` lists common tasks (dev, check, release, rollback). Or run from the repo root with pnpm:

- `pnpm dev` — web (http://localhost:3000) and docs together
- `pnpm dev:web`, `pnpm dev:docs` — one at a time
- `pnpm build`

## Conventions

- Keep scope narrow: no RAG, embeddings, evals, or workflow engines in core (see `specs/overview.md`).
- Optional integrations are subpath exports with optional peer dependencies.
- Marketing copy never names competitors.
- The web app styles itself with Blume-matching tokens in `web/app/globals.css` so the landing page and `/docs` look like one site.
