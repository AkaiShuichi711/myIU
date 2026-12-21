# myIU Portal — Deployment Guide

---

## Overview

Three environments, one codebase:

| Environment | Trigger | DB |
|---|---|---|
| **local** | `make start` + `make portal` | `myiu_local` |
| **dev / prod** | Manual — no CI/CD pipeline yet (see below) | `myiu_dev` / `myiu_prod` |

> **Admin panel is a separate deployment.** `myIU-admin` is its own sibling repo (not a subdirectory of this one) with its own backend (`:8081`) and frontend (`:3000`). It must be built/deployed independently of the portal.

> Render blueprints are included separately in this repo and the `myIU-admin` repo. The two apps still need to be connected to their own GitHub repositories.

---

## Local Development

### Start the database

```bash
make start
# Creates myiu_local in PostgreSQL docker container on :5432
```

### Configure environment

```bash
cp backend/.env.example backend/.env
# Required: AZURE_CLIENT_ID, AZURE_CLIENT_SECRET, AZURE_TENANT_ID
# Optional: SMTP_USER, SMTP_PASS (Gmail App Password) — for email notifications
#           FRONTEND_URL — defaults to http://localhost:5173
```

### Run backend on host (with hot reload)

```bash
# Terminal 1 — portal backend
make portal
# → http://localhost:8080/swagger-ui.html
```

### Run frontend

```bash
# Terminal 2
make fe-portal   # → http://localhost:5173
```

### Admin panel

Separate app, separate repo (`myIU-admin`) — not started by anything in this repo. First admin
account is auto-seeded on its first boot from `ADMIN_DEFAULT_EMAIL`/`ADMIN_DEFAULT_PASSWORD` in its
own `.env` (defaults `admin@iu.edu.vn` / `Admin@123`, change them). See that repo's README for setup.
Log in at `http://localhost:3000` once it's running.

### Run tests

```bash
make test
# Testcontainers pulls postgres:16 automatically — no local DB needed for tests
```

### Reset local DB

```bash
make db-reset
# Wipes myiu_local volume and recreates it
# Flyway re-runs V1–V12 migrations on next backend start
```

---

## Building Docker Images

### Build all images locally

```bash
make images
```

### Build individual image

```bash
# Portal backend
docker build -t myiu-portal-backend:local backend/

# Portal frontend (inject API URL at build time)
docker build \
  --build-arg VITE_API_URL=https://dev-api.myiu.edu.vn \
  -t myiu-portal-frontend:dev \
  frontend/
```

### Multi-stage build details

```dockerfile
# Stage 1: resolve Maven dependencies (cached when pom.xml unchanged)
# Stage 2: compile + package JAR (-DskipTests)
# Stage 3: Eclipse Temurin 21-jre-alpine (~250MB image)
# Non-root user: adduser appuser
# JVM: -XX:+UseContainerSupport -XX:MaxRAMPercentage=60.0 -XX:+UseG1GC
```

---

## Dev / Production Deployment (manual)

For the free demo setup, follow [Free Demo Deployment](#free-demo-deployment) below. For other environments, deploy each app separately:

```bash
# Portal (this repo)
docker build -t myiu-portal-backend:TAG backend/
docker build --build-arg VITE_API_URL=<api-url> -t myiu-portal-frontend:TAG frontend/

# Admin (separate repo — run from inside myIU-admin/)
docker build -t myiu-admin-backend:TAG backend/
docker build --build-arg VITE_API_URL=<admin-api-url> -t myiu-admin-frontend:TAG frontend/
```

Push each image to your registry and run it on the target server with the right env file (`.env.dev`/`.env.prod`, not committed — see `backend/.env.example` in each repo for the variables each service needs). Point both backends at the same PostgreSQL instance/database; only the portal backend runs Flyway.

---

## Free Demo Deployment

The checked-in Render blueprints describe the two backend services:

- Portal: `render.yaml` in this repository
- Admin: `render.yaml` in the separate `myIU-admin` repository

Recommended free-tier layout:

| Component | Service |
|---|---|
| Portal frontend | Cloudflare Pages, root directory `frontend` |
| Admin frontend | Cloudflare Pages, root directory `frontend` in `myIU-admin` |
| Portal backend | Render Docker web service |
| Admin backend | Render Docker web service |
| Shared PostgreSQL | Neon Free |
| Shared uploads | Neon Object Storage |

This is suitable for a demo, not production uptime. Render Free services sleep after 15 minutes without traffic, cold starts can take about a minute, and their local files are ephemeral. Neon Free suspends idle compute and includes 5 GB of Object Storage per project. Render's free Postgres expires after 30 days, so use Neon for a database that should remain available beyond the demo window. Check current limits before launch:
[Render Free](https://render.com/docs/free), [Neon pricing and limits](https://neon.com/pricing).

### 1. Create the database and file bucket

1. Use the Neon Free project in Singapore (`myiu-demo`, database `myiu`) or create a new Neon project and database for the demo.
2. Copy the pooled PostgreSQL connection details from Neon. `DB_URL` must be a JDBC URL with SSL enabled, for example `jdbc:postgresql://<pooled-host>/<database>?sslmode=require`. Keep the hostname, database, username, and password from the Neon connection details.
3. In the Neon project, select the `production` branch and create a private Object Storage bucket (for example, `myiu-uploads`). Neon Free includes 5 GB of Object Storage per project; Free does not require a payment card. Do not make the bucket public; file downloads are streamed through the Portal API. Only known raster image extensions are rendered inline; all other uploaded files are downloaded as attachments.
4. In Neon Console, use **Connect → Storage** to get the production branch's S3 endpoint and region, and create a branch-scoped credential with `storage:read` and `storage:write`. Treat its access key and secret as credentials; enter them only in the Render dashboard, never in Git or chat. Both backends must use the same endpoint, region, bucket, and credential.
5. Do not import the local database: this plan starts with a new demo database. The Portal backend applies Flyway migrations at startup; deploy it before the Admin backend. The Admin backend uses `ddl-auto: none`.

### 2. Create the Cloudflare Pages sites

Create one Pages project per repository, connected to the appropriate GitHub branch:

| Setting | Portal | Admin |
|---|---|---|
| Root directory | `frontend` | `frontend` |
| Build command | `npm ci && npm run build` | `npm ci && npm run build` |
| Build output | `dist` | `dist` |
| Environment variable | `VITE_API_URL` | `VITE_API_URL` |

Set `VITE_API_URL` to the corresponding public Render backend URL after creating the Render services. It is embedded in the frontend build, so redeploy/rebuild Pages after changing it. These URLs are public configuration, not secrets.

For the current Portal demo, the Pages site is `https://myiu.pages.dev` and its API is `https://myiu-portal-api.onrender.com`; set the Portal `VITE_API_URL` to that API URL. The Admin URL is added after its services are deployed.

### 3. Create the Render backend services

In Render, create a Blueprint instance from each repo and select its `render.yaml`. The blueprints use the free plan and Singapore region, and disable automatic deploys until each service is configured. Complete all `sync: false` environment variables in the Render dashboard; never commit their values.

**Portal service** — set these values:

| Variable | Value |
|---|---|
| `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | Neon pooled JDBC connection |
| `JWT_SECRET` | New random secret of at least 256 bits |
| `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET`, `AZURE_TENANT_ID` | Existing Microsoft Entra app registration |
| `APP_BASE_URL` | Public Portal API URL, e.g. `https://myiu-portal-api.onrender.com` |
| `FRONTEND_URL` | Portal Pages URL |
| `CORS_ALLOWED_ORIGINS` | Exact Portal Pages origin, without a trailing slash |
| `STORAGE_PROVIDER` | `s3` (set by blueprint) |
| `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Neon Object Storage details and scoped credential from step 4 |

**Admin service** — use the same Neon database, `JWT_SECRET`, and Neon Object Storage values:

| Variable | Value |
|---|---|
| `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | Same Neon connection as Portal |
| `JWT_SECRET` | Exactly the same value as Portal |
| `ADMIN_FRONTEND_URL` | Exact Admin Pages origin |
| `APP_BASE_URL` | Public Portal API URL; Admin uploads are served by Portal |
| `ADMIN_DEFAULT_EMAIL`, `ADMIN_DEFAULT_PASSWORD` | New admin credentials; choose a strong unique password |
| `STORAGE_PROVIDER`, `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Same Neon Object Storage configuration as Portal |

Both backends bind to Render's `PORT`. The public health endpoint `/actuator/health` is intentionally permitted without authentication and does not expose health details. Both Dockerfiles cap the JVM heap at 35% of the container limit and use Serial GC to leave more native-memory headroom on Render's 512 MiB free instances; Hikari pools are also reduced for the small instances. The Portal disables the optional SMTP health indicator in production so an unconfigured mail server does not block the Render health check; email sending remains available when SMTP credentials are configured.

### 4. Configure Microsoft sign-in

In Microsoft Entra ID → App registrations → Authentication, add a **Web** redirect URI exactly matching:

`https://<portal-api-host>.onrender.com/login/oauth2/code/microsoft`

Set `APP_BASE_URL` to that same Portal API origin and `FRONTEND_URL` to the Portal Pages origin. After deployment, sign in to Admin with the configured initial admin credentials and create/activate a Portal user; Microsoft login only succeeds for an existing active user.

### 5. Verify the deployment

1. Check both Render services are healthy at `/actuator/health`.
2. Open the Admin Pages URL, sign in, and verify database-backed user management.
3. Create/activate a Portal user in Admin, then test Microsoft sign-in on the Portal Pages URL.
4. Upload and download a small file through both apps to verify that both backends use the same Neon Object Storage bucket.
5. Test WebSocket notifications after the first request wakes the Portal backend.

S3-compatible storage is enabled by `STORAGE_PROVIDER=s3`; local development continues using `STORAGE_PROVIDER=local` and `./uploads`. Hosted file content is stored in Neon Object Storage, while Portal upload metadata remains in the shared PostgreSQL database.

---

## Database Migration

Flyway runs automatically on backend startup. **Only portal backend runs Flyway.**

```bash
# Check migration status (local)
cd backend
./mvnw flyway:info -Dspring.profiles.active=local

# Run migrations manually (dev)
./mvnw flyway:migrate -Dspring.profiles.active=dev

# NEVER run flyway:clean on dev or prod — it drops all tables
```

New migrations: add `V{N+1}__description.sql` to `backend/src/main/resources/db/migration/`.

Current migrations:
- V1: initial schema (users, posts, courses, forms, notifications, grades)
- V2: admin_users
- V3: user_provisioning audit tables
- V4: support_tickets
- V5: login_sessions
- V6: course_schedules
- V7: seed data
- V8: assignment_submissions
- V9: attendance_records
- V10: extended seed data
- V11: cascade deletes and missing submission FK
- V12: precise login-session location

---

## Monitoring

| Endpoint | Purpose |
|---|---|
| `http://server:8080/actuator/health` | Liveness check |
| `http://server:8080/actuator/prometheus` | Prometheus metrics scrape |
| `http://server:9090` | Prometheus UI |
| `http://server:3001` | Grafana dashboards |

Key metrics to watch:
- `http_server_requests_seconds` — request latency p95/p99
- `hikaricp_connections_active` — DB pool utilization
- `jvm_memory_used_bytes` — heap usage (alert if > 80%)

---

## Cross-Platform Notes

| Task | Windows (Git Bash) | macOS / Linux |
|---|---|---|
| Start DB | `make start` | Same |
| Run backend | `SPRING_PROFILES_ACTIVE=local ./mvnw spring-boot:run` | Same |
| Run backend (PowerShell) | `$env:SPRING_PROFILES_ACTIVE="local"; .\mvnw.cmd spring-boot:run` | N/A |
| Build JAR | `./mvnw package -DskipTests` | Same |
| Generate JWT secret | `openssl rand -hex 64` (in Git Bash) | Same |

---

## Troubleshooting

### Backend fails to start: "Could not resolve placeholder 'JWT_SECRET'"

On dev/prod profile, `JWT_SECRET` env var is not set — no fallback on non-local profiles.
Fix: add `JWT_SECRET=...` to your `.env` file.

### Email not sending

Check: `SMTP_USER` and `SMTP_PASS` are set in `.env`. Use a **Gmail App Password** (not your account password): Google Account → Security → 2-Step Verification → App passwords.
Backend logs warning `[EmailService] SMTP not configured — skipping` if fromAddress is blank.

### WebSocket connection fails

Ensure `/ws` is in the CORS allowed origins and the backend's `SecurityConfig` permits `/ws/**` without authentication (JWT is validated at STOMP level by `WebSocketAuthInterceptor`).

### Login fails: "Schema-validation: missing table [X]"

Flyway migrations haven't all run. Check:
```bash
./mvnw flyway:info -Dspring.profiles.active=local
```
Ensure V1–V12 exist in `backend/src/main/resources/db/migration/` and seed files exist under `backend/src/main/resources/db/seed/`.

### assignment_submissions or attendance_records table missing

Flyway V8 and V9 migrations may not have been applied. Run:
```bash
./mvnw flyway:migrate -Dspring.profiles.active=local
```
Expected files:
- `V8__assignment_submissions.sql`
- `V9__attendance_records.sql`

### Docker build fails: "mvnw: permission denied"

```bash
git update-index --chmod=+x backend/mvnw
git commit -m "fix: mvnw executable permission"
```

### Port 5432 already in use

```yaml
# docker-compose.local.yml
ports:
  - "5433:5432"
```
Then update `DB_URL=jdbc:postgresql://localhost:5433/myiu_local`.

### "Network Error" in the admin frontend

The admin backend (separate `myIU-admin` repo, port 8081) isn't running — it's never started by
anything in this repo (`make portal`/`make fe-portal` only touch the portal). Start it from that
repo, or via `make admin` here if you have both repos checked out as siblings.
