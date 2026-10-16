# Contributing to Loom

Thanks for your interest in Loom. Bug reports, fixes, docs improvements, and ideas are all welcome.

Loom is in early development, so APIs can still change before 1.0. For anything larger than a small fix, open an issue first so we can agree on the approach before you write the code.

## Reporting bugs

[Open an issue](https://github.com/ThembinkosiThemba/useloom/issues/new) with:

- the `useloom` version, your Node.js version, and your framework (Next.js, Hono, and so on)
- the model provider you use
- the smallest code that reproduces the problem
- what you expected and what happened instead, including any error output

Please search existing issues first.

## Suggesting features

Open an issue describing the problem you want solved, not only the API you have in mind. Loom is small on purpose: retrieval, embeddings, evals, and workflow engines stay out of the core. Optional integrations ship as subpath exports (like `useloom/supabase`) with optional peer dependencies, so they cost nothing for apps that don't import them.

## Development setup

You need Node.js 24 (CI uses it; the package supports `>=20.16`) and [pnpm](https://pnpm.io). The repository pins its pnpm version in `package.json`, so `corepack enable` picks the right one.

```bash
git clone https://github.com/ThembinkosiThemba/useloom.git
cd useloom
pnpm install
```

The repository is a pnpm workspace:

```
packages/useloom         the framework, published to npm as useloom
packages/useloom/templates/next
                         the starter app that `loom create` copies
examples/next            example app with two agents (http://localhost:3001)
docs                     documentation site (Blume), served under /docs
web                      landing site (Next.js)
```

Common commands, from the repository root:

```bash
pnpm dev                          # landing site and docs
pnpm dev:example                  # example app; add keys to examples/next/.env.local
pnpm --filter useloom test        # framework tests
pnpm --filter useloom typecheck
pnpm --filter useloom build
```

Common tasks also live in the `Makefile`; run `make` to list them. `make check` runs the typecheck, tests, and build in one go.

## Making changes

1. Fork the repository and create a branch from `main`.
2. Make your change. Add or update tests in `packages/useloom/test` for any change to the framework.
3. Update the docs in `docs/content` when you change behavior or add an API.
4. If you change the starter template, keep it minimal and make sure it still builds: `pnpm --filter loom-starter build`.
5. Run `make check` (or the three `pnpm --filter useloom` commands above).
6. Add a changeset if the change affects `useloom` users (see below).
7. Open a pull request.

### Changesets

Release notes come from [changesets](https://github.com/changesets/changesets). For any user-facing change to `useloom`, run:

```bash
pnpm changeset
```

Pick the bump (`patch` for fixes, `minor` for features, `major` for breaking changes) and write one or two sentences describing the change from a user's point of view. Commit the generated file in `.changeset/` with your pull request. Changes to the docs, the landing site, or the example app don't need one.

### Pull requests

- Keep each pull request focused on one change.
- Describe what changed and why, and link the related issue.
- CI must pass. It typechecks, tests, and builds the framework, builds the example app, starter template, landing site, and docs, and runs `loom create` for each provider against the packed package.

Maintainers handle versioning and publishing to npm; contributors don't need to bump versions.

## Releasing (maintainers)

Releases run from a clean `main` and take one command, for example `make release-minor MSG="Add the MCP connector"`. It records the changelog entry, bumps the version, runs the checks, publishes to npm, and tags the release. `make rollback` points `latest` back at an earlier version if a release goes wrong; run `make` for the full list.

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
