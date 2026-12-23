# Vercel Deployment Guide

This monorepo is pre-configured for **Vercel Services** via the root [`vercel.json`](../../vercel.json).

## Architecture

| Service | Root | Framework | Routing |
| :--- | :--- | :--- | :--- |
| `api` | `apps/api` | Node (`server.vercel.js`) | `/api/*` |
| `web` | `apps/web` | Next.js | `/*` (default) |
| `website` | `apps/website` | Next.js | Dedicated marketing site |

- **Same-origin API calls**: `apps/web/next.config.ts` automatically sets `NEXT_PUBLIC_API_URL=/api/v1` when `VERCEL=1`, so browser requests hit `/api/v1/*` and are rewritten by `vercel.json` to the `api` service without CORS issues.
- **API bundling**: `apps/api` uses `pnpm --filter @occd/api deploy:vercel` (`build` + `flatten-node-modules.cjs` + `bundle-vercel.cjs`) to output a self-contained `deploy/` directory.
- **Native dependencies**: `pnpm-workspace.yaml` explicitly allows `argon2`, `esbuild`, and `unrs-resolver` build scripts so native binaries compile cleanly on Vercel.

## 1. Prerequisites

Install the Vercel CLI if you haven't already:

```bash
pnpm add -g vercel
vercel login
vercel link
```

## 2. Environment Variables

Set these in the Vercel Dashboard (Project Settings → Environment Variables) or via `vercel env add`:

### `api` Service

| Variable | Required | Description |
| :--- | :--- | :--- |
| `DATABASE_URL` | Yes | PostgreSQL connection string (`postgres://...`). `POSTGRES_URL` or `POSTGRES_PRISMA_URL` are also supported automatically. |
| `JWT_SECRET` | Yes | Secret for signing JWTs (must be unique and **at least 32 characters** in production). |
| `JWT_EXPIRES_IN` | Optional | Token expiration duration (defaults to `7d`). |
| `NODE_ENV` | Recommended | `production` (set automatically by Vercel). |
| `CORS_ORIGIN` | Optional | Comma-separated allowed origins (`https://mustefa-usman-occd*.vercel.app` is allowed automatically). |

### `web` Service

- `API_URL` is automatically injected by Vercel's service binding in `vercel.json`.
- `NEXT_PUBLIC_API_URL` defaults to `/api/v1` on Vercel.

## 3. Deploy

From the repository root:

```bash
# Deploy a preview environment
pnpm deploy:preview

# Deploy to production
pnpm deploy:prod
```

To test the API Vercel bundle locally before deploying:

```bash
pnpm vercel:build:api
```

## 4. Database Migrations & Seeding

After your first deployment (with `DATABASE_URL` pointing to your production/preview database):

```bash
# Run Drizzle migrations
pnpm --filter @occd/api db:migrate

# (Optional) Seed initial data
pnpm --filter @occd/api db:seed
```
