# MyOrg — Fullstack Nx Monorepo

Fullstack Nx Monorepo with **React 19 + Vite**, **NestJS 12**, **PostgreSQL 16 + Prisma ORM**, **Firebase Authentication (Google OAuth)**, and **Docker Compose** (isolated internal DB network + reusable Prisma image).

## 1. Tech Stack

- **Monorepo**: Nx 24 (`apps/frontend`, `apps/backend`, `libs/shared-types`, `libs/shared-utils`, `libs/auth`, `libs/database`)
- **Frontend**: React 19, TypeScript, Vite 8, React Router 6, Firebase Web SDK (`firebase/auth`)
- **Backend**: NestJS 12, TypeScript, Firebase Admin SDK (`firebase-admin`), `class-validator`, Swagger (`/api/docs`)
- **Database**: PostgreSQL 16 + Prisma ORM 6 (`my-org-prisma:latest` standalone image for migrate / seed / studio)
- **Infrastructure**: Docker Multi-stage Builds + Docker Compose (`db_network` internal + `app_network` bridge)

## 2. System Architecture

```mermaid
flowchart LR
  User["Browser / User"]
  FE["React Frontend\napps/frontend (:3000)\nNginx + Vite"]
  BE["NestJS Backend\napps/backend (:3001)\nFirebase Admin SDK + Prisma"]
  DB[("PostgreSQL 16\n:5432 internal only\npostgres_data volume")]
  PRISMA["Prisma Image\nmy-org-prisma:latest\n(migrate / seed / studio)"]
  FB["Firebase Auth\nGoogle OAuth Provider"]

  User -->|HTTP :3000| FE
  User <-->|Google Sign-In Popup| FB
  FE -->|REST API + Bearer ID Token :3001| BE
  BE <-->|verifyIdToken / revokeRefreshTokens| FB
  BE -->|db_network internal| DB
  PRISMA -->|db_network internal| DB
```

### Network & Boundary Rules

- **`db_network` (`internal: true`)**: PostgreSQL has **no published host port (`5432`)** and no internet access; only `backend` and `prisma-*` containers can connect.
- **`app_network` (`bridge`)**: Connects `frontend`, `backend`, and `prisma-*` for external egress (e.g. Firebase Admin token verification) and host port publishing (`3000`, `3001`, optional `127.0.0.1:5555`).
- **Nx ESLint Module Boundaries**: `scope:frontend` may only import `scope:shared` and is explicitly blocked from `@nestjs/*`, `@prisma/client`, `prisma`, and `firebase-admin`.

## 3. Database ERD

```mermaid
erDiagram
  USERS ||--o{ AUDIT_LOGS : has

  USERS {
    string id PK "cuid()"
    string firebase_uid UK "Firebase UID"
    string email UK
    string display_name "nullable"
    string avatar_url "nullable"
    string cover_url "nullable"
    enum role "USER | ADMIN"
    boolean is_active "default true"
    datetime last_login_at "nullable"
    datetime created_at
    datetime updated_at
  }

  AUDIT_LOGS {
    string id PK "cuid()"
    string user_id FK "ON DELETE CASCADE"
    string action "LOGIN | PROFILE_UPDATE | LOGOUT"
    datetime created_at
  }
```

## 4. Authentication Sequence Diagram

```mermaid
sequenceDiagram
  autonumber
  participant U as User / Browser
  participant FE as React Frontend
  participant FB as Firebase Auth (Google)
  participant BE as NestJS Backend
  participant DB as PostgreSQL (Prisma)

  U->>FE: Click "Continue with Google" (/login)
  FE->>FB: signInWithPopup(auth, googleProvider)
  FB-->>FE: UserCredential + Firebase ID Token
  FE->>BE: POST /api/auth/login (Authorization: Bearer <ID_TOKEN>)
  BE->>FB: verifyIdToken(token, checkRevoked=true)
  FB-->>BE: DecodedIdToken (uid, email, name, picture)
  BE->>DB: Transaction: find/create User by firebase_uid & insert LOGIN audit log
  DB-->>BE: User record
  BE-->>FE: 200 OK { user, isNewUser }
  FE-->>U: Redirect to / (authenticated state)

  Note over FE,BE: Authenticated requests (GET /api/auth/me, PATCH /api/users/me)
  FE->>BE: Request + Bearer <ID_TOKEN> (auto-retries once with getIdToken(true) on 401)
  BE->>FB: FirebaseAuthGuard -> verifyIdToken(token, true)
  BE->>DB: ActiveUserGuard -> findByFirebaseUid(uid) & check isActive
  BE-->>FE: 200 OK (JSON)

  Note over FE,BE: Logout
  U->>FE: Click "Log out"
  FE->>BE: POST /api/auth/logout (Bearer <ID_TOKEN>)
  BE->>FB: revokeRefreshTokens(uid)
  BE->>DB: Insert LOGOUT audit log
  FE->>FB: signOut(auth)
```

## 5. API Endpoints

Swagger UI: `http://localhost:3001/api/docs`

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | API & PostgreSQL connectivity health check |
| `POST` | `/api/auth/login` | Bearer Firebase ID Token | Verify token and sync/create user in PostgreSQL |
| `GET` | `/api/auth/me` | Bearer + Active User | Get current user profile |
| `POST` | `/api/auth/logout` | Bearer Firebase ID Token | Revoke Firebase refresh tokens & write audit log |
| `PATCH` | `/api/users/me` | Bearer + Active User | Update `displayName`, `avatarUrl`, `coverUrl` |
| `GET` | `/api/users` | Bearer + Active + `ADMIN` | List all users (RBAC protected) |

## 6. Setup & Deployment

### Prerequisites

- Docker Desktop (Docker Compose v2)
- A Firebase project with **Authentication -> Sign-in method -> Google** enabled
  - Authorized domains: `localhost`
  - Google Cloud Console Web OAuth Client authorized redirect URI: `https://<your-project-id>.firebaseapp.com/__/auth/handler`
  - Generate a Service Account key under **Project settings -> Service accounts**

### Quick Start (Single Command)

1. Copy `.env.example` to `.env` and fill in your PostgreSQL password and Firebase credentials:
   ```bash
   cp .env.example .env
   ```
2. Build and start the full stack:
   ```bash
   docker compose up -d --build
   ```
3. Access the app:
   - Frontend: `http://localhost:3000`
   - Backend API: `http://localhost:3001/api/health`
   - Swagger Docs: `http://localhost:3001/api/docs`

> Note: `VITE_FIREBASE_*` values are embedded at Frontend build time. Rebuild with `docker compose up -d --build frontend` after modifying them.

### Standalone Prisma Operations (Docker)

```bash
# Run migrations manually
npm run prisma:migrate

# Seed demo users
npm run prisma:seed

# Start / stop Prisma Studio on http://127.0.0.1:5555
npm run prisma:studio:up
npm run prisma:studio:down
```

### Backup & Restore PostgreSQL

```bash
# Backup
mkdir -p backups
docker compose exec -T postgres pg_dump -U postgres -d my_org_db --clean --if-exists > backups/backup.sql

# Restore
docker compose exec -T postgres psql -U postgres -d my_org_db < backups/backup.sql
```

### Local Development & Verification

```bash
npm install
npm run db:generate
npx nx run-many -t build lint test typecheck
npx nx graph
```
