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

.PHONY: help install dev dev-web dev-docs build registry push

help: ## List commands
	@echo "Loom"
	@echo
	@grep -hE '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | sed -E 's/^([a-zA-Z_-]+):.*## (.*)/  \1|\2/' | column -t -s '|'

install: ## Install workspace dependencies
	pnpm install

dev: ## Run the landing site and docs
	pnpm dev

dev-web: ## Run the landing site only
	pnpm dev:web

dev-docs: ## Run the docs only
	pnpm dev:docs

build: ## Build the docs and the landing site
	pnpm build

registry: ## Build the registry JSON into web/public/r (commit the result)
	pnpm registry:build

push: ## Push main to origin and the deploy remote
	pnpm push
