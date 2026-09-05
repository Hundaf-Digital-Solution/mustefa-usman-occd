#!/usr/bin/env bash
set -e

echo "==> Running Drizzle Database Migrations for OCCD System..."
pnpm --filter @occd/api db:migrate
echo "==> Migrations completed successfully."
