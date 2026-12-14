# Vercel container image for the OCCD API service.
# Build context is the repository root (monorepo: pnpm workspace).
FROM node:22-slim

RUN corepack enable

WORKDIR /app

COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY packages ./packages
COPY apps/api ./apps/api

RUN pnpm install --frozen-lockfile
RUN pnpm --filter @occd/api build

EXPOSE 80

# OCCD_CONTAINER tells src/server.ts to start listening — inside a Vercel
# container VERCEL=1 is set, which would otherwise suppress app.listen().
CMD ["node", "-e", "process.env.OCCD_CONTAINER='1';require('/app/apps/api/dist/server.js')"]
