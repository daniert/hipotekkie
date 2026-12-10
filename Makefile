# Common development, testing and run commands. `make help` lists them.
.DEFAULT_GOAL := help
.PHONY: help install dev build preview lint typecheck test test-watch test-ui coverage e2e e2e-pwa e2e-install icons check ci clean

help: ## Show this help
	@grep -hE '^[a-z0-9-]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*## "}; {printf "  \033[36m%-12s\033[0m %s\n", $$1, $$2}'

node_modules: package.json pnpm-lock.yaml
	pnpm install --frozen-lockfile
	@touch node_modules

install: node_modules ## Install dependencies (pnpm install --frozen-lockfile)

dev: node_modules ## Start the dev server with hot reload
	pnpm run dev

build: node_modules ## Type-check and build for production into dist/
	pnpm run build

preview: build ## Build and serve the production bundle locally
	pnpm run preview

lint: node_modules ## Run ESLint
	pnpm run lint

typecheck: node_modules ## Type-check with TypeScript
	pnpm run typecheck

test: node_modules ## Run unit and component tests once
	pnpm run test

test-watch: node_modules ## Run tests in watch mode
	pnpm run test:watch

test-ui: node_modules ## Open the Vitest UI
	pnpm run test:ui

coverage: node_modules ## Run tests with coverage report
	pnpm run test:coverage

e2e-install: node_modules ## Download the Playwright Chromium browser
	pnpm exec playwright install chromium

e2e: node_modules ## Run Playwright end-to-end tests (desktop and mobile)
	pnpm run test:e2e

e2e-pwa: node_modules ## Build and check the PWA: manifest, offline, iOS metas
	pnpm run test:e2e:pwa

icons: node_modules ## Regenerate every icon from public/logo.svg
	pnpm run icons

check: lint typecheck test ## Lint, type-check and unit tests

ci: check build e2e e2e-pwa ## Everything CI runs

clean: ## Remove build and test output
	trash dist coverage test-results playwright-report 2>/dev/null || true
