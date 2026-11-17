# Contributing to Loom

Bug reports, fixes and ideas are welcome. Loom is being rebuilt as a design kit for eve. The plan lives in the tracking issue [#19](https://github.com/ThembinkosiThemba/useloom/issues/19).

## Workflow

1. Every change starts from an issue. For anything new, open one first so we can agree on the approach.
2. Branch from `main` as `feat/<topic>`. One branch can cover several issues.
3. Open a pull request that closes its issues (`Closes #12`). CI must pass.

## Development setup

You need Node.js 24 and [pnpm](https://pnpm.io). `corepack enable` picks the pinned version.

```bash
git clone https://github.com/ThembinkosiThemba/useloom.git
cd useloom
pnpm install
pnpm dev          # landing site (http://localhost:3000) and docs
```

```
registry/   kit source
web/        landing site (Next.js)
docs/       documentation (Blume), served under /docs
```

Run `make` to list common tasks.

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
