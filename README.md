# MyOrg — Fullstack Monorepo (Nx + React + NestJS + Prisma + PostgreSQL + OAuth 2.0 / OIDC + JWT)

Fullstack application built inside an **Nx Monorepo**, orchestrated with **Docker Compose** (React Frontend, NestJS Backend, Standalone Prisma Image, isolated PostgreSQL), authenticating users via **OAuth 2.0 / OIDC Authorization Code Flow** combined with **Internal JWT Access & Refresh Tokens**.

---

## 1. Tech Stack

| Layer | Technology |
| --- | --- |
| Monorepo | Nx 24 |
| Frontend | React 19, Vite 8, TypeScript, React Router |
| Backend | NestJS 12, TypeScript, `jsonwebtoken`, Swagger, `class-validator` |
| ORM / Database | Prisma ORM 6 / PostgreSQL 16 |
| Authentication | OAuth 2.0 / OIDC (Google) + Internal JWT (Access Token + Rotating Refresh Token) |
| Infrastructure | Docker (Multi-stage builds) & Docker Compose (`db_network` internal + `app_network`) |

---

## 2. System Architecture

```mermaid
flowchart TB
  Browser["Browser / Front-End SPA"]
  OAuth["OAuth 2.0 / OIDC Server\n(Google)"]

  subgraph AppNet["Docker Bridge: app_network"]
    FE["React Frontend (Nginx)\napps/frontend | :3000 -> :80"]
    BE["NestJS Backend\nCallback API + Auth API + Users API\napps/backend | :3001"]
  end

  subgraph DbNet["Docker Internal Network: db_network (internal: true)"]
    PG[("PostgreSQL 16\n:5432 internal only\nVolume: postgres_data")]
    PRISMA["Prisma Tooling Image\nprisma-migrate / seed / studio"]
  end

  Browser -->|HTTP :3000| FE
  Browser -->|1. Redirect Login| OAuth
  OAuth -->|2. Auth Code -> /api/oauth/callback| BE
  BE -->|3-4. Exchange Code & 7-8. Verify Tokens / UserInfo| OAuth
  Browser -->|6. POST /api/auth/oauth/login & JWT API calls :3001/api| BE
  BE -->|9-10. Prisma ORM| PG
  PRISMA -->|Migrate / Seed / Studio| PG
```

---

## 3. Database ERD

```mermaid
erDiagram
  USERS {
    string id PK "cuid()"
    string provider "e.g. google"
    string provider_id "Provider sub / ID"
    string email UK "Unique email"
    string display_name "Nullable"
    string avatar_url "Nullable"
    string cover_url "Nullable"
    UserRole role "USER | ADMIN"
    boolean is_active "Default true"
    datetime last_login_at "Nullable"
    datetime created_at "Indexed"
    datetime updated_at
  }

  REFRESH_TOKENS {
    string id PK "cuid()"
    string user_id FK "References users.id (CASCADE)"
    string token_hash UK "SHA-256 hash of Refresh JWT"
    datetime expires_at
    datetime revoked_at "Nullable"
    datetime created_at
  }

  AUDIT_LOGS {
    string id PK "cuid()"
    string user_id FK "References users.id (CASCADE)"
    string action "LOGIN | REFRESH | PROFILE_UPDATE | LOGOUT"
    datetime created_at "Composite index (user_id, created_at)"
  }

  USERS ||--o{ REFRESH_TOKENS : "has many"
  USERS ||--o{ AUDIT_LOGS : "has many"
```

---

## 4. 11-Step OAuth 2.0 / OIDC + Internal JWT Sequence Diagram

```mermaid
sequenceDiagram
  actor User
  participant FE as Front-End (React)
  participant OAuth as OAuth Server (Google)
  participant CB as BE Callback API (/api/oauth/callback)
  participant Auth as BE Auth API (/api/auth/oauth/login)
  participant DB as PostgreSQL (Prisma)

  User->>FE: Click "Continue with Google"
  FE->>OAuth: 1. Redirect Login (client_id, redirect_uri, scope, response_type=code, state)
  OAuth-->>CB: 2. Redirect with Authorization Code (?code=...&state=...)
  CB->>OAuth: 3. POST /token (code, client_id, client_secret, redirect_uri)
  OAuth-->>CB: 4. Return OAuth access_token + id_token
  CB-->>FE: 5. 302 Redirect to /auth/callback#access_token=...&id_token=...&state=...
  Note over FE: FE reads hash & immediately clears URL via history.replaceState
  FE->>Auth: 6. POST /api/auth/oauth/login { accessToken, idToken }
  Auth->>OAuth: 7. Verify id_token (/tokeninfo) + fetch UserInfo (/userinfo)
  OAuth-->>Auth: 8. Return verified User Info (sub, email, name, picture)
  Auth->>DB: 9. $transaction: find or create User + AuditLog(LOGIN)
  DB-->>Auth: 10. Return internal User detail
  Auth->>DB: Store SHA-256 hash of internal Refresh Token
  Auth-->>FE: 11. Return { user, isNewUser, tokens: { accessToken, refreshToken } }

  Note over FE,Auth: Subsequent API requests & silent token rotation
  FE->>Auth: GET /api/auth/me (Authorization: Bearer internalAccessToken)
  alt Access token expired (401)
    FE->>Auth: POST /api/auth/refresh { refreshToken }
    Auth->>DB: Rotate RefreshToken hash atomically
    Auth-->>FE: Fresh { accessToken, refreshToken }
  end
```

---

## 5. Project Structure & Boundaries

```text
my-org/
├── apps/
│   ├── frontend/          # scope:frontend (React SPA, OAuth redirect + /auth/callback + JWT auto-refresh)
│   └── backend/           # scope:backend  (NestJS Callback API, Auth API, Users API, Health, Swagger)
├── libs/
│   ├── shared-types/      # scope:shared   (Shared TS interfaces for AuthUser, AuthTokens, DTO payloads)
│   ├── shared-utils/      # scope:shared   (Shared validation/format helpers)
│   ├── auth/              # scope:backend  (OAuthProviderService, JwtTokenService, JwtAuthGuard, ActiveUserGuard, RolesGuard)
│   └── database/          # scope:backend  (Prisma schema, migrations, seed, PrismaService, UserRepository, RefreshTokenRepository)
├── docker/
│   ├── backend.Dockerfile
│   ├── frontend.Dockerfile
│   ├── prisma.Dockerfile
│   ├── prisma-entrypoint.sh
│   └── nginx.conf
├── docker-compose.yml
└── .env.example
```

ESLint enforces `@nx/enforce-module-boundaries` so `scope:frontend` can only import `scope:shared` and cannot import `@my-org/database`, `@my-org/auth`, `@prisma/client`, `prisma`, `jsonwebtoken`, or `@nestjs/*`.

---

## 6. API Endpoints

Swagger UI: `http://localhost:3001/api/docs`

| Group | Method | Endpoint | Auth | Description |
| --- | --- | --- | --- | --- |
| Health | `GET` | `/api/health` | Public | Checks API & PostgreSQL connectivity (`200` / `503`) |
| **Callback API** | `GET` | `/api/oauth/callback` | Public (OAuth redirect) | Steps 2–5: exchanges `code` for provider tokens & redirects to FE `/auth/callback#...` |
| **Auth API** | `POST` | `/api/auth/oauth/login` | Public (OAuth tokens in body) | Steps 6–11: verifies OAuth tokens with provider, syncs user in DB, issues internal JWT pair |
| **Auth API** | `POST` | `/api/auth/refresh` | Public (Refresh JWT in body) | Rotates internal Refresh Token & issues a new Access/Refresh JWT pair |
| **Auth API** | `GET` | `/api/auth/me` | Bearer Access JWT + Active User | Returns authenticated user profile |
| **Auth API** | `POST` | `/api/auth/logout` | Bearer Access JWT | Revokes internal refresh token(s) & logs `LOGOUT` audit event |
| Users | `PATCH` | `/api/users/me` | Bearer Access JWT + Active User | Updates `displayName` / `avatarUrl` / `coverUrl` |
| Users | `GET` | `/api/users` | Bearer Access JWT + `ADMIN` role | Lists all users (RBAC `403` guard) |

---

## 7. Quick Start & Deployment

### Prerequisites
- Docker & Docker Compose (PostgreSQL on the host machine is **not** required)
- A Google Cloud **OAuth 2.0 Client ID (Web application)** with Authorized redirect URI:
  `http://localhost:3001/api/oauth/callback`

### Setup
1. Copy `.env.example` to `.env` and fill in `POSTGRES_PASSWORD`, `OAUTH_CLIENT_ID`, `OAUTH_CLIENT_SECRET`, `VITE_OAUTH_CLIENT_ID`, `JWT_ACCESS_SECRET`, and `JWT_REFRESH_SECRET`:
   ```bash
   cp .env.example .env
   ```
2. Start the entire stack with a single command:
   ```bash
   docker compose up -d --build
   ```
   - Frontend: `http://localhost:3000`
   - Backend API: `http://localhost:3001/api`
   - Swagger Docs: `http://localhost:3001/api/docs`
   - Prisma migrations (`prisma migrate deploy`) execute automatically via `prisma-migrate` before `backend` starts.
   - PostgreSQL runs strictly inside Docker's `db_network` (`internal: true`) — port `5432` is **not** exposed to host or external networks.

### Standalone Prisma Docker Image (Toggleable & DB-Portable)
```bash
# Toggle Prisma Studio ON / OFF inside Docker (http://localhost:5555)
npm run prisma:studio:up
npm run prisma:studio:down

# Run seed or manual migration via the Prisma image
npm run prisma:seed
npm run prisma:migrate
```

### Useful Commands
```bash
# Workspace checks
npm run build
npm run lint
npm run test
npm run graph

# Regenerate local Prisma Client types after editing schema.prisma
npm run db:generate

# Backup & restore PostgreSQL from Docker container
mkdir -p backups
docker compose exec -T postgres pg_dump -U postgres -d my_org_db --clean --if-exists > backups/backup.sql
docker compose exec -T postgres psql -U postgres -d my_org_db < backups/backup.sql
```
