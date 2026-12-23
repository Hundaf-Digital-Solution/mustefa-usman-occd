# ADR 003: Authentication, Password Hashing, Session Management & Role-Based Access Control

## Status

Accepted (Revised Architecture & Security Adjustments)

## Context

Mustefa Usman OCCD operates a multi-branch soft drinks distribution, warehouse inventory, and mobile sales management platform across Ethiopian regional branches (e.g., Bale Robe, Ginir, and expanding).

The platform supports four core operational user roles:

- `SUPER_ADMIN` (Central executive management, cross-branch oversight, master settings)
- `BRANCH_ADMIN` (Branch warehouse management, local counter sales, driver loading dispatch)
- `DRIVER` (Mobile van sales, stock delivery, digital invoicing, daily cash collection)
- `FINANCE` (Financial reconciliation, credit control, cash settlements, bank deposits)

Key operational and security constraints:

1. **Password Security**: Credential storage must withstand GPU/ASIC offline attacks and memory-hard cracking techniques without imposing prohibitive overhead on standard backend instances.
2. **Session & Token Management**: Field drivers and branch clerks operate on variable cellular connections. Token storage must resist client-side script theft (XSS), token replay, and unauthorized session extension.
3. **Multi-Tenant Branch Isolation**: Non-Super Admin personnel must be strictly isolated to their assigned operational branch. The server must never trust client-supplied branch or role declarations.
4. **Clean / Hexagonal Modular Monolith Boundaries**: Authentication and authorization must remain decoupled from specific database engines or web frameworks through explicit domain models, ports, and use cases.

---

## Decision

### 1. Password Hashing Architecture

- **Algorithm**: **Argon2id** (`argon2` library) configured according to OWASP guidelines:
  - Memory cost: `65,536 KiB` (64 MiB)
  - Time cost: `3` iterations
  - Parallelism: `1` thread
  - Hash length: `32` bytes
  - Type: `argon2id` (type `2`)
- **Port / Adapter Boundary**:
  - Domain port: `PasswordHasherPort` (`hash(plainText): Promise<string>`, `verify(hash, plainText): Promise<boolean>`).
  - Infrastructure adapter: `Argon2PasswordHasher`.
- **Timing-Attack Mitigation**:
  - `LoginUseCase` performs a constant-time dummy verification against a precomputed dummy Argon2id hash whenever an unrecognized user identity is queried, preventing username/phone enumeration via response latency.

---

### 2. JWT Claim Minimization & Authority Chain

- **Access JWT Claims**:
  The access token must **NOT** be treated as the authoritative authorization source for roles, permissions, or branch assignments. The access JWT contains only the minimal identity and session claims:
  ```json
  {
    "sub": "<user_uuid>",
    "sid": "<auth_session_uuid>",
    "iat": 1788874559,
    "exp": 1788875459
  }
  ```
- **Authoritative Identity & Authorization Flow**:
  Role, account active status, and branch scoping are determined **authoritatively by server-side state**:
  ```
  Authenticated Principal (sub, sid)
          ↓
  Server-Side User Record (users table)
          ↓
  Authoritative Active Status (users.is_active)
          ↓
  Authoritative Role (users.role)
          ↓
  Authoritative Branch Assignment (users.branch_id)
          ↓
  Resource Authorization & Branch-Scoped DB Query
  ```
- **Zero Client Trust**:
  The server **never trusts**:
  - `role` from request payload or headers
  - `branchId` / `branch_id` from request payload or headers
  - permissions or privileges declared by client code

---

### 3. Browser Token Storage & Cookie Strategy

To prevent long-lived credential theft via Cross-Site Scripting (XSS):

- **Access Token**:
  - Short-lived (10–15 minutes).
  - Maintained in application **memory** (e.g., React state / module-scoped variable) where practical.
- **Refresh Token / Session**:
  - Stored in a secure **`HttpOnly` Cookie** (`occd_refresh_token`):
    - `HttpOnly: true` (inaccessible to JavaScript `document.cookie` / XSS scripts)
    - `Secure: true` in production (enforced over HTTPS)
    - `SameSite: "Lax"` (mitigates Cross-Site Request Forgery while permitting top-level navigation)
    - `Path: "/api/v1/auth"` (scoped strictly to auth endpoints: `/refresh`, `/logout`)
- **Prohibition of LocalStorage for Credentials**:
  - Long-lived refresh tokens must **NEVER** be persisted in browser `localStorage` or `sessionStorage`.
  - Application memory and `HttpOnly` cookies provide defense-in-depth without exposing persistent session credentials to client-side scripts.

---

### 4. Canonical Role Definition

- Roles are strictly defined by the single source of truth in `packages/config/src/constants.ts` (`SYSTEM_ROLES`):
  ```typescript
  export const SYSTEM_ROLES = {
    SUPER_ADMIN: "SUPER_ADMIN",
    BRANCH_ADMIN: "BRANCH_ADMIN",
    DRIVER: "DRIVER",
    FINANCE: "FINANCE",
  } as const;
  ```
- **Canonical Finance Role**:
  - The canonical role is **`FINANCE`** throughout the backend, database schemas, frontend routing, and domain contracts.
  - The system will **not** create or alias alternate roles such as `ACCOUNTANT` or `ACCOUNTANT_FINANCE`.

---

### 5. Server-Side Session Model & Atomic Rotation

- **Session Persistence (`auth_sessions` table)**:
  - `id`: `UUID PRIMARY KEY DEFAULT gen_random_uuid()`
  - `user_id`: `UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE`
  - `token_digest`: `VARCHAR(128) NOT NULL UNIQUE` (SHA-256 digest of refresh token)
  - `device_info`: `VARCHAR(255)`
  - `ip_address`: `VARCHAR(45)`
  - `expires_at`: `TIMESTAMPTZ NOT NULL` (7 days)
  - `revoked_at`: `TIMESTAMPTZ NULL`
  - `created_at`: `TIMESTAMPTZ NOT NULL DEFAULT NOW()`
  - `updated_at`: `TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- **Cryptographic Refresh Token**:
  - Issued as a high-entropy cryptographically secure random string (`crypto.randomBytes(32).toString("hex")`, 64 hex characters).
  - Plaintext is **never** saved in the database; only the SHA-256 digest is stored.
- **Atomic Rotation**:
  - Each `/refresh` request atomically revokes the consumed session (`revoked_at = NOW()`) and issues a fresh session and refresh token.
  - **Replay Detection**: If a revoked or already consumed refresh token is presented, the request is rejected with `401 Unauthorized` and all related active sessions for that user can be flagged/invalidated.

---

### 6. Access Token Revocation & Logout Semantics

- **Explicit Logout**:
  - Primary mechanism: Marks the server-side refresh session `revoked_at = NOW()` and clears the `HttpOnly` refresh cookie.
  - The already-issued short-lived access JWT (10–15 minutes) expires naturally via its standard expiration timestamp (`exp`).
- **Bounded Exposure**:
  - Because access tokens have a very short lifetime (10–15 minutes), token blacklists in Redis/in-memory caches are avoided unless explicit instant invalidation across all distributed micro-instances is strictly justified.
  - When immediate global cutoff is required (e.g., account compromise or role change), the session ID (`sid`) in the token is validated against the server-side `auth_sessions` table.

---

### 7. User Status & Account Deactivation Policy

- **`users.is_active` is authoritative**:
  - **Login Attempt**: Inactive users (`is_active = false`) are rejected with `401 Unauthorized`.
  - **Token Refresh**: When refreshing a token, `users.is_active` is verified. If inactive, the refresh is rejected and all active sessions for the user are immediately revoked.
  - **Authorization Verification**: Server-side principal resolution verifies that the user record remains active before executing sensitive operations.

---

### 8. Multi-Tenant Branch Scoping & Authorization Architecture

- **Branch Scope Enforcement Model**:
  - `SUPER_ADMIN`: Possesses global clearance (`branch_id = null`). Can query or perform operations across all branches.
  - `BRANCH_ADMIN` and `DRIVER`: Strictly bound to their verified server-side `users.branch_id`.
- **Enforcement Layers**:
  1. **HTTP Middleware Layer (`requireBranchAccess`)**:
     - Extracts the requested branch identifier from route parameters (`req.params.branchId`) or validated request payload.
     - Compares it with the server-side authenticated user's `branch_id`.
     - Rejects any mismatch with `403 Forbidden` (`FORBIDDEN_CROSS_BRANCH_ACCESS`).
  2. **Application / Repository Boundary**:
     - Database queries for branch-scoped entities (inventory, loading, sales, invoices, customers) explicitly parameterize `WHERE branch_id = :userBranchId`.
     - Prevents indirect data leakage or unauthorized mutation even if route parameters are bypassed.

---

## Consequences

### Positive

- **High XSS Resistance**: Refresh tokens are isolated from JavaScript execution inside an `HttpOnly`, `Secure`, `SameSite=Lax` cookie.
- **Minimal Token Surface**: Minimized access JWTs prevent reliance on stale client claims and eliminate token tampering risks.
- **Strict Multi-Tenant Scoping**: All branch operations enforce the server-side `branch_id`, preventing cross-branch manipulation.
- **Canonical Consistency**: Single canonical `FINANCE` role preserves integrity across the database and application layers.
- **Instant Deactivation**: Inactive users cannot refresh tokens or prolong session activity.

### Trade-offs

- Storing access tokens in memory requires SPA clients to trigger a silent refresh via the `HttpOnly` cookie upon page reload.
- Server-side principal and session validation requires indexed database queries, balanced by short-lived stateless verification for non-critical reads.
