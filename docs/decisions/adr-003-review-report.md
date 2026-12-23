# ADR 003 Review & Security Adjustment Report

**Project**: Mustefa Usman OCCD Soft Drinks Distribution System  
**Document**: ADR 003 Review & Correction  
**Date**: September 8, 2026  
**Status**: Approved & Revised in [003-authentication-and-rbac.md](file:///home/tensae/Desktop/hundaf/mustefa-usman-occd/docs/decisions/003-authentication-and-rbac.md)

---

## 1. What Was Changed

1. **Access JWT Claims Minimized**:
   - Stripped authoritative role, permissions, and branch scoping claims from the access JWT payload.
   - Minimized claims to core identity and session attributes: `sub` (User UUID), `sid` (Auth Session UUID), `iat`, and `exp`.

2. **Browser Storage Strategy Hardened**:
   - Explicitly eliminated `localStorage` and `sessionStorage` as storage targets for long-lived refresh credentials.
   - Established in-memory storage for short-lived access tokens and secure `HttpOnly`, `Secure`, `SameSite=Lax` cookies for refresh tokens.

3. **Canonical Role Enforced**:
   - Reaffirmed `packages/config` as the single source of truth for `SYSTEM_ROLES`.
   - Codified **`FINANCE`** as the canonical finance role across all contracts, database schemas, and permission guards, explicitly disallowing duplicate roles (`ACCOUNTANT`, `ACCOUNTANT_FINANCE`).

4. **Multi-Layered Branch Scoping**:
   - Established the authoritative branch security chain: `Authenticated Principal -> Server-Side User -> Current Role -> Branch Assignment -> Resource Authorization -> Branch-Scoped Query`.
   - Clarified that request-supplied branch identifiers (`branchId`, `vehicleId`, etc.) cannot be trusted as authorization proof.
   - Mandated query-level parameterization (`WHERE branch_id = :userBranchId`) at the repository boundary in addition to HTTP middleware checks.

5. **Session Revocation & Logout Semantics**:
   - Clarified that logout explicitly invalidates the server-side refresh session (`auth_sessions.revoked_at = NOW()`) and clears the `HttpOnly` cookie.
   - Documented that the short-lived access token expires naturally within 10–15 minutes, avoiding heavy distributed blacklists while maintaining `sid` validation for high-security events.

6. **Authoritative Account Deactivation**:
   - Formalized `users.is_active` enforcement at login, refresh, and session authorization, guaranteeing that deactivated accounts cannot refresh tokens or prolong session lifespans.

---

## 2. Why It Was Changed

- **XSS Attack Surface Reduction**: Storing refresh tokens in JavaScript-accessible storage (`localStorage`) leaves long-lived credentials vulnerable to exfiltration in the event of an XSS vulnerability. `HttpOnly` cookies isolate credentials from the DOM and script runtimes.
- **Stale Privilege Prevention**: When user roles, permissions, or branch assignments change or accounts are deactivated, stateless claims inside long-lived or unverified tokens create security synchronization gaps. Server-side resolution ensures the system enforces real-time administrative changes.
- **Defense Against Parameter Tampering (IDOR)**: In a multi-branch enterprise, malicious or compromised users might attempt to switch branches by altering query parameters (`?branchId=...`) or body values. Multi-layered validation (middleware + repository-level query scoping) ensures branch isolation is unbreakable.
- **Architectural Purity & Canonical Consistency**: Ensuring clean separation between domain ports and infrastructure adapters while adhering to canonical definitions in `@occd/config` prevents schema drift and fragmentation across the monorepo.

---

## 3. Final JWT Structure

### Specifications

- **Algorithm**: `HS256` (HMAC SHA-256)
- **Lifetime**: `15m` (900 seconds)
- **Header**:
  ```json
  {
    "alg": "HS256",
    "typ": "JWT"
  }
  ```
- **Payload Claims**:
  ```json
  {
    "sub": "909cb559-00cb-4ea9-91e1-cbc555bec643",
    "sid": "330211ce-abc8-410a-a133-3d9d15523880",
    "iat": 1788874559,
    "exp": 1788875459
  }
  ```
- **Claim Definitions**:
  - `sub`: Subject identifier — UUID of the authenticated user in the `users` table.
  - `sid`: Session identifier — UUID of the active session record in the `auth_sessions` table.
  - `iat`: Timestamp of token issuance (UNIX epoch seconds).
  - `exp`: Timestamp of token expiration (UNIX epoch seconds).

---

## 4. Final Browser Token Strategy

| Token             | Storage Medium                                 | Transport Method                                           | Lifetime      | Protection Mechanisms                                             |
| ----------------- | ---------------------------------------------- | ---------------------------------------------------------- | ------------- | ----------------------------------------------------------------- |
| **Access Token**  | Application Memory (SPA State / React Context) | `Authorization: Bearer <token>` header                     | 10–15 Minutes | Inaccessible to persistent browser storage; purged on tab close   |
| **Refresh Token** | `HttpOnly` Cookie (`occd_refresh_token`)       | Automatic browser cookie header (Scoped to `/api/v1/auth`) | 7 Days        | `HttpOnly`, `Secure` (in prod), `SameSite="Lax"`, Path-restricted |

### Client Session Lifecycle

1. **Login**: Client submits credentials to `/api/v1/auth/login`. Response delivers the short-lived access token in the JSON body (held in memory) and sets the `occd_refresh_token` cookie as `HttpOnly`.
2. **Authenticated Requests**: Client sends the in-memory access token in the `Authorization: Bearer` header.
3. **Silent Refresh**: When the access token expires, or upon application initialization/page reload, the client invokes `POST /api/v1/auth/refresh` with `credentials: "include"`. The server validates the cookie, rotates the session, sets a new cookie, and returns a fresh in-memory access token.
4. **Logout**: Client invokes `POST /api/v1/auth/logout`. Server marks the session revoked in the database, clears the `HttpOnly` cookie (`Max-Age=0`), and client purges the in-memory access token.

---

## 5. Final RBAC Strategy

### Canonical System Roles (`packages/config`)

1. **`SUPER_ADMIN`**: Global executive privileges across all branches, configurations, user management, and audit logs.
2. **`BRANCH_ADMIN`**: Management of assigned branch inventory, local counter sales, and driver vehicle loading.
3. **`DRIVER`**: Field vehicle sales, stock handovers, customer invoices, and daily cash collection.
4. **`FINANCE`**: Cross-branch or headquarters financial reconciliation, credit accounts, bank deposits, and payment approvals.

### Authorization Workflow

- Roles are never parsed from client payloads.
- Middleware (`requireAuth`) resolves the user from the database via `sub`.
- Middleware (`requireRole(...allowedRoles)`) checks whether the user's authoritative `users.role` satisfies the required role:
  - If match: Execution proceeds.
  - If mismatch: HTTP `403 Forbidden` (`INSUFFICIENT_PERMISSIONS`) is returned.

---

## 6. Final Branch Authorization Strategy

### Security Model & Authority Chain

```
┌────────────────────────────────────────────────────────┐
│             Authenticated Principal (sub)              │
└──────────────────────────┬─────────────────────────────┘
                           │ Resolves
                           ▼
┌────────────────────────────────────────────────────────┐
│             Server-Side User (users table)             │
│            Validates: users.is_active = true           │
└──────────────────────────┬─────────────────────────────┘
                           │ Determines
                           ▼
┌────────────────────────────────────────────────────────┐
│         Current Role (users.role) & Branch ID          │
│                (users.branch_id)                       │
└──────────────────────────┬─────────────────────────────┘
                           │ Evaluates
                           ▼
┌────────────────────────────────────────────────────────┐
│             Resource Authorization Guard               │
│  - SUPER_ADMIN: Global clearance                       │
│  - BRANCH_ADMIN / DRIVER: Must match users.branch_id   │
└──────────────────────────┬─────────────────────────────┘
                           │ Enforces
                           ▼
┌────────────────────────────────────────────────────────┐
│       Branch-Scoped Database Query (Repository Layer)   │
│       WHERE branch_id = :authoritativeBranchId          │
└────────────────────────────────────────────────────────┘
```

### Protection Against Parameter Tampering

- Changing `branchId`, `branch_id`, `vehicleId`, or `customerId` in request query strings or JSON bodies cannot bypass branch isolation.
- If a `BRANCH_ADMIN` or `DRIVER` attempts to query or mutate an entity outside their authoritative branch, the request is rejected immediately with `403 Forbidden` (`FORBIDDEN_CROSS_BRANCH_ACCESS`).

---

## 7. Remaining Security Concerns & Considerations

1. **SPA Page Reload (Silent Refresh Dependency)**:
   - Because access tokens reside in memory, a browser refresh clears application state. The web client must perform a fast, silent initialization call to `/api/v1/auth/refresh` using the `HttpOnly` cookie before rendering protected views.
2. **CSRF Protection on Cookie Endpoints**:
   - Because cookies are used for `/refresh` and `/logout`, standard CSRF protections apply. `SameSite="Lax"`, origin checking (`req.headers.origin`), and requiring `POST` with `application/json` provide defense-in-depth against cross-site request forgery.
3. **Short-Lived Access Token Window**:
   - A revoked user or session retains access token validity until the token's 10–15 minute `exp` timestamp elapses, unless session `sid` verification against `auth_sessions` is queried on high-risk operations. This is an intentional, industry-standard architectural trade-off that balances database throughput against revocation immediacy.
4. **Clock Drift Between Distributed Nodes**:
   - Token validation should tolerate modest clock skew (e.g., 5–10 seconds) to avoid false authentication rejections across load-balanced application instances.

---

## Conclusion & Stop Condition

ADR 003 has been reviewed and updated in full alignment with the requested security constraints and architecture adjustments. No implementation code has been modified. Awaiting the next instruction.
