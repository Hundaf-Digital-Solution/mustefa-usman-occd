# Milestone 2A Implementation Report: Authentication Core

**Project**: Mustefa Usman OCCD Soft Drinks Distribution System  
**Milestone**: Milestone 2A — Authentication Core Implementation  
**Status**: Completed & Verified  
**Date**: September 8, 2026

---

## 1. Repository Inspection

Prior to modifying code, the repository was inspected across all dimensions:

- **Monorepo Architecture**: pnpm workspaces managed by Turborepo 2.10.12 with apps (`apps/api`, `apps/web`, `apps/website`) and packages (`packages/config`, `packages/contracts`, `packages/typescript-config`, `packages/eslint-config`).
- **Clean / Hexagonal Boundaries**: `apps/api/src/modules/auth/` structured strictly into `domain/`, `application/ports/`, `application/use-cases/`, `infrastructure/`, and `presentation/`.
- **Database & Drizzle**: PostgreSQL 16 on port 5435 (`occd-postgres` container) managed with Drizzle ORM and node-postgres (`pg`).
- **Shared Contracts & Enums**: Single canonical source of truth for roles in `@occd/config` (`SYSTEM_ROLES.SUPER_ADMIN`, `BRANCH_ADMIN`, `DRIVER`, `FINANCE`).
- **Web App**: Next.js 15 App Router (`apps/web`) serving internal enterprise users (`SUPER_ADMIN`, `BRANCH_ADMIN`, `DRIVER`, `FINANCE`).

---

## 2. Files Created

- `apps/api/src/infrastructure/database/schema/auth-sessions.schema.ts` — Drizzle schema for `auth_sessions` table.
- `apps/api/src/infrastructure/database/migrations/0001_lame_the_captain.sql` — Drizzle migration adding `users.password_hash` and `auth_sessions` table.
- `apps/api/src/modules/auth/domain/auth.types.ts` — Domain entities (`AuthenticatedPrincipal`, `AuthoritativeUser`, `AccessTokenPayload`, `AuthTokens`, `AuthSession`).
- `apps/api/src/modules/auth/application/ports/password-hasher.port.ts` — Password hashing port abstraction.
- `apps/api/src/modules/auth/application/ports/token-service.port.ts` — Token lifecycle port abstraction.
- `apps/api/src/modules/auth/application/ports/auth-session-repository.port.ts` — Session persistence port.
- `apps/api/src/modules/auth/application/ports/auth-user-repository.port.ts` — User lookup port.
- `apps/api/src/modules/auth/application/use-cases/login.use-case.ts` — Login use case with timing attack mitigation.
- `apps/api/src/modules/auth/application/use-cases/refresh-token.use-case.ts` — Refresh token rotation use case.
- `apps/api/src/modules/auth/application/use-cases/logout.use-case.ts` — Session revocation use case.
- `apps/api/src/modules/auth/application/use-cases/get-current-user.use-case.ts` — Profile retrieval use case.
- `apps/api/src/modules/auth/infrastructure/argon2-password-hasher.ts` — Concrete Argon2id adapter.
- `apps/api/src/modules/auth/infrastructure/jwt-token.service.ts` — Concrete HS256 JWT adapter.
- `apps/api/src/modules/auth/infrastructure/drizzle-auth-session.repository.ts` — Concrete session repository adapter.
- `apps/api/src/modules/auth/infrastructure/drizzle-auth-user.repository.ts` — Concrete user repository adapter.
- `apps/api/src/modules/auth/presentation/auth.middleware.ts` — Stateless `requireAuth`, `requireRole`, `requireBranchAccess`.
- `apps/api/src/modules/auth/presentation/login-rate-limiter.middleware.ts` — Process-local 10 attempts/15 min rate limiter.
- `apps/api/src/modules/auth/presentation/auth.controller.ts` — Express controller managing cookies & responses.
- `apps/api/src/modules/auth/presentation/auth.routes.ts` — Express router mounting endpoints.
- `apps/api/tests/auth.test.ts` — 23 security, session, and RBAC tests.
- `apps/web/src/components/auth/ProtectedRoute.tsx` — Client-side route guard with loading state protection.
- `apps/web/src/app/admin/page.tsx` — Protected super-admin placeholder.
- `apps/web/src/app/branch/page.tsx` — Protected branch-admin placeholder.
- `apps/web/src/app/driver/page.tsx` — Protected driver placeholder.
- `apps/web/src/app/finance/page.tsx` — Protected finance placeholder.
- `packages/contracts/src/auth/auth.contract.ts` — Shared Zod schemas for auth request/response payloads.
- `docs/decisions/003-authentication-and-rbac.md` — Authoritative ADR 003.
- `docs/decisions/adr-003-review-report.md` — Security adjustment audit report.

---

## 3. Files Modified

- `apps/api/package.json` — Added `argon2`, `cookie-parser`, `@types/cookie-parser`.
- `apps/api/src/app/app.ts` — Registered `cookieParser()` and CORS origin error handler.
- `apps/api/src/app/middleware.ts` — Updated error handler to return 403 on CORS/CSRF origin failures.
- `apps/api/src/app/routes.ts` — Mounted `/auth` router under `/api/v1`.
- `apps/api/src/config/env.ts` — Added validation for `JWT_SECRET`, `JWT_EXPIRES_IN`, `REFRESH_TOKEN_EXPIRES_IN_DAYS`, `ARGON2_*`.
- `apps/api/src/infrastructure/database/schema/users.schema.ts` — Added `password_hash` column.
- `apps/api/src/infrastructure/database/schema/index.ts` — Exported `authSessionsTable`.
- `apps/api/src/infrastructure/database/schema/relations.ts` — Wired relations between `users` and `auth_sessions`.
- `apps/api/src/shared/types/index.ts` — Updated `AuthenticatedUser` to support minimal principal `{ userId, sessionId }` and on-demand `resolved` profile.
- `packages/contracts/src/index.ts` — Re-exported auth contracts.
- `apps/web/src/lib/auth-context.tsx` — Implemented memory-only access token, silent refresh via HttpOnly cookie.
- `apps/web/src/app/login/page.tsx` — Interactive login UI with Zod validation.
- `apps/web/src/app/layout.tsx` — Wrapped application tree in `AuthProvider`.

---

## 4. Database Changes

1. **`users` Table Alteration**:
   - Column added: `password_hash VARCHAR(255) NOT NULL DEFAULT ''`.
2. **`auth_sessions` Table Creation**:
   - `id`: `UUID PRIMARY KEY DEFAULT gen_random_uuid()`
   - `user_id`: `UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE`
   - `token_digest`: `VARCHAR(128) NOT NULL UNIQUE` (SHA-256 hash of refresh token)
   - `device_info`: `VARCHAR(255)`
   - `ip_address`: `VARCHAR(45)`
   - `expires_at`: `TIMESTAMPTZ NOT NULL` (7-day lifespan)
   - `revoked_at`: `TIMESTAMPTZ NULL` (Explicit revocation timestamp)
   - `created_at`: `TIMESTAMPTZ NOT NULL DEFAULT NOW()`
   - `updated_at`: `TIMESTAMPTZ NOT NULL DEFAULT NOW()`
3. **Database Indexes Added**:
   - `idx_auth_sessions_user_id` on `auth_sessions(user_id)`
   - `idx_auth_sessions_hashed_token` on `auth_sessions(token_digest)`
   - `idx_auth_sessions_expires_at` on `auth_sessions(expires_at)`

---

## 5. Migration

- **Migration File**: `apps/api/src/infrastructure/database/migrations/0001_lame_the_captain.sql`.
- Generated cleanly without altering Milestone 1 migration `0000_flimsy_proudstar.sql`.
- Applied and validated against running PostgreSQL container (`occd-postgres` on port 5435).

---

## 6. Password Hashing

- **Algorithm**: `Argon2id` via `argon2` v0.41.1.
- **Tuned Parameters**:
  - Memory Cost: `65,536 KiB` (64 MiB)
  - Time Cost: `3` iterations
  - Parallelism: `1` thread
- **Application Port**: `PasswordHasherPort` injected into `LoginUseCase`. No direct library calls in domain logic.
- Plaintext passwords are never stored, logged, or exposed in any API response or token claim.

---

## 7. Login Flow

1. Client sends `POST /api/v1/auth/login` with `identifier` and `password`.
2. Payload validated via `LoginRequestSchema`.
3. User queried in `users` table by username or email.
4. If user not found: constant-time dummy verification executed against precomputed hash, returns generic 401.
5. If found: Argon2id verification executed against `users.password_hash`. Returns generic 401 on mismatch.
6. User `is_active` verified. Returns 401 if inactive.
7. Cryptographically secure raw refresh token generated (64 hex characters).
8. SHA-256 digest computed and stored in `auth_sessions` alongside client IP and User-Agent.
9. Minimal access JWT signed containing only `sub: user.id` and `sid: session.id`.
10. `HttpOnly`, `Secure` (prod), `SameSite=Lax`, `Path=/api/v1/auth`, `Max-Age=7d` cookie set for `occd_refresh_token`.
11. Returns JSON response containing `{ accessToken, tokenType: "Bearer", expiresIn: 900, user: safeUserData }`. Raw refresh token is **never** returned in JSON.

---

## 8. JWT Implementation

- **Algorithm**: `HS256` signed using `JWT_SECRET` from validated environment configuration.
- **Lifetime**: 15 minutes (900 seconds).
- **Claims Payload**:
  ```json
  {
    "sub": "<user_uuid>",
    "sid": "<auth_session_uuid>",
    "iat": 1788874559,
    "exp": 1788875459
  }
  ```
- Strictly stripped of `role`, `branchId`, `email`, `phone`, and permissions.

---

## 9. Refresh-Token Implementation

- Raw refresh token: 64-character high-entropy random string (`crypto.randomBytes(32).toString("hex")`).
- Stored strictly as SHA-256 digest in `auth_sessions.token_digest`.
- Consumed strictly via `HttpOnly` cookie on `POST /api/v1/auth/refresh`.
- **Atomic Rotation**: Upon refresh, old session is marked `revoked_at = NOW()`, a new session is inserted, a new digest stored, a new cookie set, and a new minimal access token returned.
- Replay attacks or reuse of revoked tokens fail with 401.

---

## 10. Session Implementation

- Sessions persisted in `auth_sessions`.
- Unique index on `token_digest` prevents duplicate token persistence.
- Session expiry: 7 days.
- Revocation tracking via `revoked_at`.
- Cascading delete on user deletion.

---

## 11. Logout

- Client invokes `POST /api/v1/auth/logout`.
- Server reads refresh token from `HttpOnly` cookie.
- Hashes token and marks session `revoked_at = NOW()`.
- Clears `occd_refresh_token` cookie via `Max-Age=0`.
- Access JWT expires naturally within 15 minutes.

---

## 12. /auth/me

- `GET /api/v1/auth/me` protected by `requireAuth`.
- Reads `req.user.userId`.
- Queries authoritative user record and associated branch from PostgreSQL.
- Returns safe DTO: `id`, `fullName`, `username`, `email`, `role`, `branchId`, `branch`, `isActive`.
- Never exposes `password_hash`, `token_digest`, or refresh token.

---

## 13. requireAuth

- Middleware validates Authorization header: `Bearer <token>`.
- Cryptographically verifies signature and expiration in-memory (no database query).
- Validates `sub` and `sid`.
- Attaches minimal principal `{ userId: payload.sub, sessionId: payload.sid }` to `req.user`.
- Complies with high-performance stateless verification rule.

---

## 14. RBAC

- Middleware `requireRole(...allowedRoles)` resolves user on-demand from PostgreSQL.
- Verifies `users.is_active = true`.
- Verifies `allowedRoles.includes(user.role)`.
- Canonical roles enforced: `SUPER_ADMIN`, `BRANCH_ADMIN`, `DRIVER`, `FINANCE`.
- Unauthorized requests receive `403 Forbidden`.

---

## 15. Branch Authorization

- Middleware `requireBranchAccess(extractor)` enforces multi-tenant branch boundaries:
  - `SUPER_ADMIN`: Global clearance.
  - `BRANCH_ADMIN` & `DRIVER`: Strictly verified against `user.branchId`.
- Mismatches rejected with `403 Forbidden`.
- Client-supplied `branchId` in body or query is treated as input, not authorization proof.

---

## 16. Rate Limiting

- Middleware `loginRateLimiter` enforces 10 attempts per 15-minute window per IP.
- Process-local memory store with automatic garbage collection.
- Resets on successful authentication.
- Generic 429 response prevents username existence disclosure.

---

## 17. CSRF

- Cookie endpoints (`/auth/refresh`, `/auth/logout`) protected via:
  1. `POST`-only method enforcement.
  2. `SameSite="Lax"` cookie attribute.
  3. Origin header validation against configured `CORS_ORIGIN`. Mismatches rejected with `403 Forbidden`.
  4. JSON content expectations.

---

## 18. Web Login

- `apps/web/src/app/login/page.tsx`:
  - Username/email and password fields.
  - Client-side Zod validation with `@hookform/resolvers/zod`.
  - Loading spinner and generic error alert.
  - Password visibility toggle.
  - On submit: calls `login` with `credentials: "include"`.

---

## 19. AuthProvider

- `apps/web/src/lib/auth-context.tsx`:
  - States: `isLoading` (initializing), `isAuthenticated`, `user`, `accessToken` in memory.
  - On mount: silent refresh to `/api/v1/auth/refresh` sending `HttpOnly` cookie.
  - Zero storage in `localStorage`, `sessionStorage`, or `indexedDB`.

---

## 20. Protected Routes

- `ProtectedRoute` component:
  - Displays loading skeleton while `isLoading` is true (prevents premature redirects / loops).
  - Redirects to `/login` if unauthenticated.
  - Displays "Access Restricted" screen if role does not match `allowedRoles`.
- Placeholders created: `/admin`, `/branch`, `/driver`, `/finance`.

---

## 21. Tests

23 comprehensive automated tests in `apps/api/tests/auth.test.ts`:

- Argon2id hashing and one-way irreversibility.
- Correct and incorrect password handling.
- Generic errors on non-existent users (timing attack protection).
- Minimal JWT claims verification (`sub`, `sid` only).
- No refresh token in JSON response body.
- Refresh token delivered and refreshed strictly via HttpOnly cookie.
- Cookie clearing on logout.
- Rejection of revoked refresh sessions.
- Stateless `requireAuth` operation.
- Role-based authorization across `SUPER_ADMIN`, `BRANCH_ADMIN`, `DRIVER`, `FINANCE`.
- Multi-tenant branch boundary enforcement.
- Immediate rejection upon account deactivation (`is_active = false`).
- CSRF Origin check defense.

---

## 22. Security Audit

Grep search audit across the workspace confirmed:

- `localStorage`: 0 credentials stored (file `auth-storage.ts` deleted).
- `sessionStorage`: 0 usages.
- `IndexedDB`: 0 usages.
- Plaintext passwords: 0 stored or logged.
- `JWT_SECRET`: Read strictly from environment configuration.
- Canonical role: `FINANCE` used uniformly (0 duplicate role enums).
- Client branch IDs: Never trusted for authorization proof.

---

## 23. Commands Executed

- `pnpm --filter @occd/contracts build`
- `pnpm --filter @occd/api add cookie-parser && pnpm --filter @occd/api add -D @types/cookie-parser`
- `pnpm --filter @occd/api db:migrate`
- `pnpm --filter @occd/api test`
- `pnpm test`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm build`

---

## 24. Test Result

- **API Test Suite**: 36 passed (36/36, 100% pass rate).
- **Workspace Tests**: Passed across all packages.

---

## 25. Typecheck Result

- **Workspace Typecheck**: Passed across all 7 packages (0 errors).

---

## 26. Lint Result

- **Workspace Linting**: Passed across all 7 packages (0 warnings, 0 errors).

---

## 27. Build Result

- **Turborepo Production Build**: 5/5 tasks successful:
  - `@occd/config` built
  - `@occd/contracts` built
  - `@occd/api` compiled via `tsc -p tsconfig.build.json`
  - `@occd/web` Next.js 15 production build compiled and prerendered 9 routes
  - `@occd/website` Next.js 15 production build compiled and prerendered 9 routes

---

## 28. Remaining Limitations

1. **Process-Local Rate Limiter**: The login rate limiter is in-memory. If the API is scaled horizontally across multiple Node.js instances behind a load balancer, rate limiting must transition to Redis.
2. **Access Token Lifetime Window**: Access tokens are stateless and expire after 15 minutes. High-security operations requiring instantaneous revocation check `sid` against `auth_sessions`.
3. **SPA Tab Isolation**: Because access tokens are held in-memory, opening a new browser tab performs a silent refresh via the HttpOnly cookie to acquire its own memory token.

---

## Stop Condition Check

Milestone 2A is **100% complete**. No code or UI has been written for Milestone 2B, Product Catalog, Warehouse Inventory, Sales, or Reconciliation.
