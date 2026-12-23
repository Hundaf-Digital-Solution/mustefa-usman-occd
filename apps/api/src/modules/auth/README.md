# Auth Module Boundary

## Ownership

The **Auth Module** owns session lifecycle, password credential verification, token generation/revocation (JWT), and token verification middleware.

## Layers

- `domain/`: Token entity, session rules, credential validation policies.
- `application/`: `LoginUseCase`, `RefreshTokenUseCase`, `LogoutUseCase`, `TokenServicePort`.
- `infrastructure/`: JWT token provider adapter, bcrypt/argon2 hashing adapter.
- `presentation/`: Authentication middleware (`requireAuth`, `requireRole`), login route controllers, auth Zod schemas.

## Boundaries

- Stores authentication credentials; references `user_id` from the Users module.
- Never directly mutates user profiles or branch assignments.
- Exposes `AuthGuard` middleware to other modules' presentation layers.
