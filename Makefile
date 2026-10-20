# Loom — common commands. Run `make` (or `make help`) to list them.
# Recipes use bash. On Windows, Git for Windows' bash is found automatically,
# so this works from PowerShell and cmd as well as Git Bash.

ifeq ($(OS),Windows_NT)
  GIT_USR_BIN := $(subst /mingw64/libexec/git-core,/usr/bin,$(shell git --exec-path))
  export PATH := $(GIT_USR_BIN);$(PATH)
endif

SHELL := bash
.SHELLFLAGS := -eu -o pipefail -c
.DEFAULT_GOAL := help

PKG     := useloom
PKG_DIR := packages/useloom
CURRENT  = $(shell node -p "require('./$(PKG_DIR)/package.json').version")

.PHONY: help install dev dev-web dev-docs dev-example check test typecheck build \
        changeset release-patch release-minor release-major version publish \
        undo-version rollback undeprecate unpublish guard-clean

help: ## List commands
	@echo "Loom ($(PKG)@$(CURRENT))"
	@echo
	@grep -hE '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | sed -E 's/^([a-zA-Z_-]+):.*## (.*)/  \1|\2/' | column -t -s '|'
	@echo
	@echo "Examples:"
	@echo '  make release-minor MSG="Add the MCP connector"'
	@echo '  make rollback TO=0.1.0 VERSION=0.2.0 MSG="Broken stream handling, use 0.1.0"'

# ---------------------------------------------------------------- develop

install: ## Install workspace dependencies
	pnpm install

dev: ## Run the landing site and docs
	pnpm dev

dev-web: ## Run the landing site only
	pnpm dev:web

dev-docs: ## Run the docs only
	pnpm dev:docs

dev-example: ## Run the example app (keys in examples/next/.env.local)
	pnpm dev:example

typecheck: ## Typecheck the framework
	pnpm --filter $(PKG) typecheck

test: ## Run the framework tests
	pnpm --filter $(PKG) test

build: ## Build the framework
	pnpm --filter $(PKG) build

check: typecheck test build ## Typecheck, test, and build the framework

# ---------------------------------------------------------------- release

changeset: ## Describe a change interactively (bump chosen later)
	pnpm changeset

release-patch: ## Release a bug-fix version   (MSG="...")
	@$(MAKE) --no-print-directory _release BUMP=patch

release-minor: ## Release a feature version   (MSG="...")
	@$(MAKE) --no-print-directory _release BUMP=minor

release-major: ## Release a breaking version  (MSG="...")
	@$(MAKE) --no-print-directory _release BUMP=major

_release: guard-clean
	@test -n "$(MSG)" || { echo 'MSG="..." is required: it becomes the changelog entry.'; exit 1; }
	@printf -- '---\n"$(PKG)": $(BUMP)\n---\n\n%s\n' "$(MSG)" > .changeset/release-$(BUMP)-$$(date +%s).md
	@$(MAKE) --no-print-directory version
	@$(MAKE) --no-print-directory check
	@v=$$(node -p "require('./$(PKG_DIR)/package.json').version"); \
	  git add -A && git commit -m "Release $(PKG) $$v" && echo "Committed $(PKG) $$v"
	@$(MAKE) --no-print-directory publish

version: ## Apply pending changesets (bumps version, writes CHANGELOG)
	pnpm changeset version
	pnpm install --lockfile-only

# Builds with npm inside the package: pnpm would first install the whole workspace, which fails
# while an app (like web) already depends on the version being published.
publish: guard-clean ## Publish the current version to npm, tag it, and push
	@v=$(CURRENT); \
	  if npm view $(PKG)@$$v version >/dev/null 2>&1; then echo "$(PKG)@$$v is already on npm."; exit 1; fi; \
	  (cd $(PKG_DIR) && npm run build); \
	  echo "Publishing $(PKG)@$$v (npm will ask you to approve in the browser)..."; \
	  (cd $(PKG_DIR) && npm publish --access public); \
	  git tag "$(PKG)@$$v"; \
	  git push && git push origin "$(PKG)@$$v"; \
	  echo "Released $(PKG)@$$v. The Release workflow creates the GitHub release from CHANGELOG.md."

guard-clean:
	@test -z "$$(git status --porcelain)" || { echo "Commit or stash your changes first."; git status --short; exit 1; }
	@test "$$(git branch --show-current)" = "main" || { echo "Releases run from main."; exit 1; }

# ---------------------------------------------------------------- revert
# npm never lets a version number be reused, so a published release is not undone
# by reverting git history. Roll `latest` back, deprecate the bad version, and ship a fix.

undo-version: ## Undo `make version` before it is committed
	git restore --source=HEAD --staged --worktree -- $(PKG_DIR)/package.json $(PKG_DIR)/CHANGELOG.md .changeset pnpm-lock.yaml
	git clean -fd -- .changeset
	@echo "Restored $(PKG)@$(CURRENT) and pending changesets."

rollback: ## Point `latest` at TO and deprecate VERSION   (TO=x VERSION=y MSG="...")
	@test -n "$(TO)" && test -n "$(VERSION)" || { echo 'Usage: make rollback TO=0.1.0 VERSION=0.2.0 MSG="why"'; exit 1; }
	npm dist-tag add $(PKG)@$(TO) latest
	npm deprecate $(PKG)@$(VERSION) "$(or $(MSG),Rolled back. Use $(PKG)@$(TO).)"
	@echo "npm i $(PKG) now installs $(TO). Fix forward with make release-patch."

undeprecate: ## Remove the deprecation from VERSION   (VERSION=x)
	@test -n "$(VERSION)" || { echo "Usage: make undeprecate VERSION=0.2.0"; exit 1; }
	npm deprecate $(PKG)@$(VERSION) ""

unpublish: ## Permanently remove VERSION from npm   (VERSION=x CONFIRM=x)
	@test -n "$(VERSION)" && test "$(CONFIRM)" = "$(VERSION)" || { \
	  echo "Irreversible: the version number can never be used again, and npm only allows it"; \
	  echo "within 72 hours of publishing when nothing depends on it. Prefer make rollback."; \
	  echo "To proceed: make unpublish VERSION=0.2.0 CONFIRM=0.2.0"; exit 1; }
	npm unpublish $(PKG)@$(VERSION)
