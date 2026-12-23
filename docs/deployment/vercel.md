# Vercel Deployment Guide

This monorepo deploys as **three separate Vercel projects**, all sharing a single pnpm workspace. The operations portal (`web`) is the primary user-facing URL. The API is an internal project whose URL is injected into the web project via an environment variable.

## Architecture

| Project | Root Directory (Vercel) | URL pattern | Purpose |
|:--------|:------------------------|:------------|:--------|
| `web`   | `apps/web`              | `mustefa-usman-occd-web.vercel.app` | Operations portal (primary URL) |
| `api`   | `apps/api`              | `mustefa-usman-occd-api.vercel.app` | Express REST API (serverless) |
| `website` | `apps/website`        | `mustefa-usman-occd-website.vercel.app` | Public marketing site |

### How the single-URL works

Browser requests to the web portal (`/api/v1/*`) are proxied server-side by Next.js rewrites to the API project. The browser only ever sees one domain — no CORS headers needed.

```
Browser → https://mustefa-usman-occd-web.vercel.app/api/v1/auth/login
         ↓ Next.js rewrite (server-side)
         → https://mustefa-usman-occd-api.vercel.app/api/v1/auth/login
```

This proxy is configured in `apps/web/next.config.ts` via the `API_URL` environment variable.

## 1. Prerequisites

```bash
pnpm add -g vercel
vercel login
```

## 2. Create the three Vercel projects

In the Vercel Dashboard → "Add New Project" → import this repository **three times**, once for each app:

### Project: `mustefa-usman-occd-api`
- **Root Directory**: `apps/api`
- **Framework Preset**: Other
- Vercel reads `apps/api/vercel.json` automatically.

**Environment Variables (required):**

| Variable | Value |
|:---------|:------|
| `DATABASE_URL` | Your Neon/Supabase/Vercel Postgres connection string |
| `JWT_SECRET` | Random string, **minimum 32 characters** |
| `NODE_ENV` | `production` |
| `CORS_ORIGIN` | `https://mustefa-usman-occd-web.vercel.app` (or your custom domain) |

> Tip: attach a [Neon](https://neon.tech) database integration — `POSTGRES_URL` is then injected automatically and the API uses it as a fallback for `DATABASE_URL`.

### Project: `mustefa-usman-occd-web`
- **Root Directory**: `apps/web`
- **Framework Preset**: Next.js

**Environment Variables (required):**

| Variable | Value |
|:---------|:------|
| `API_URL` | `https://mustefa-usman-occd-api.vercel.app` |

> `NEXT_PUBLIC_API_URL` is **not** required on Vercel — it defaults to `/api/v1` (same-origin via rewrite). Only set it if you use a custom domain for the API.

### Project: `mustefa-usman-occd-website`
- **Root Directory**: `apps/website`
- **Framework Preset**: Next.js

No environment variables required for the marketing site.

## 3. Deploy

Each project deploys automatically on git push. To trigger manually:

```bash
# From the repo root — deploys whichever project is linked
vercel --prod

# Or link and deploy individual projects
cd apps/web && vercel --prod
cd apps/api && vercel --prod
cd apps/website && vercel --prod
```

## 4. Database migrations

After deploying the API project for the first time, run Drizzle migrations against your production database:

```bash
# Point DATABASE_URL at your production database
DATABASE_URL=postgres://... pnpm --filter @occd/api db:migrate

# Optional: seed initial data
DATABASE_URL=postgres://... pnpm --filter @occd/api db:seed

# Optional: seed demo users (login credentials shown on the login page)
DATABASE_URL=postgres://... pnpm --filter @occd/api db:seed-demo-users
DATABASE_URL=postgres://... pnpm --filter @occd/api db:seed-catalog
```

## 5. Verifying the deployment

1. Visit `https://mustefa-usman-occd-web.vercel.app` — you should see the OCCD login page.
2. Click any "Quick Demo Login" button — the login should succeed.
3. Check the browser Network tab: requests to `/api/v1/*` return JSON (not HTML).

## Troubleshooting

### API returns "API_INITIALIZATION_FAILED"
The API started but failed to connect to the database or validate environment variables. Check:
- `DATABASE_URL` or `POSTGRES_URL` is set on the **api** project.
- `JWT_SECRET` is set and is at least 32 characters.
- The database is reachable from Vercel (use a hosted database, not `localhost`).

### Login fails with "NETWORK_ERROR" or fetch error
- Verify `API_URL` is set on the **web** project and matches the API project's URL.
- Confirm the API project deployed successfully (visit `https://mustefa-usman-occd-api.vercel.app/api/v1/health`).

### "Cannot find module" on API startup
The esbuild bundle step didn't complete. Check the Vercel build logs for the **api** project. The build command is:
```
cd ../.. && pnpm --filter @occd/api deploy:vercel
```
This runs TypeScript compilation → node_modules flattening → esbuild bundling.

### Cookies not persisting after page reload
Ensure `NODE_ENV=production` is set on the **api** project. In development mode, cookies use `SameSite=Lax` which works differently. In production, `SameSite=None; Secure` is required for the cross-service cookie to work through the Next.js rewrite proxy.
