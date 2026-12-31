# myIU Portal and Admin Deployment

This guide documents the deployed demo topology for the two myIU web applications. Portal and Admin are separate applications in separate GitHub repositories; each has its own frontend and backend.

## 0. Developer workstation and containerized local environment

Use Docker Desktop and the repository script for an isolated, repeatable local stack:

```powershell
.\scripts\dev.ps1
```

This creates a disposable `myiu_local` PostgreSQL 16 database and runs:

- Portal backend on port `8080`
- Portal frontend on port `5173`
- Admin backend on port `8081`
- Admin frontend on port `3000`

Portal runs Flyway migrations and local/dev seed data. Admin never runs migrations. The stack uses only local container credentials and local storage volumes; it does not connect to Neon, Render, or Cloudflare.

Portal Microsoft sign-in uses the existing Entra settings in `backend/.env` and
`frontend/.env`. The local startup script reads only the required keys and does not
create or modify these files. Add `http://localhost:8080/login/oauth2/code/microsoft`
as a **Web** redirect URI for the backend OAuth callback in the Entra app registration.
The Portal container uses IPv4 for outbound JVM connections because container
networks may return IPv6 addresses without providing IPv6 connectivity. The
same JVM setting is used by local and hosted Portal images.

Lifecycle commands:

| Command | Purpose |
|---|---|
| `.\scripts\dev.ps1 -Action up` | Build/reuse and start the complete stack |
| `.\scripts\dev.ps1 -Action status` | Show container health and ports |
| `.\scripts\dev.ps1 -Action logs` | Follow service logs |
| `.\scripts\dev.ps1 -Action restart` | Restart running containers |
| `.\scripts\dev.ps1 -Action down` | Stop containers, preserving database/upload volumes |
| `.\scripts\dev.ps1 -Action reset` | Ask for confirmation, then recreate the disposable database/upload volumes |


### Quality gate and production release

A developer may build/test locally, but never should push an unverified change:

```powershell
.\scripts\release.ps1 -Target portal
.\scripts\release.ps1 -Target admin
.\scripts\release.ps1 -Target both
```

After review and commit, the optional `-Push` switch is the explicit terminal deployment trigger for the repository's production branch:

```powershell
.\scripts\release.ps1 -Target portal -Push
.\scripts\release.ps1 -Target admin -Push
.\scripts\release.ps1 -Target both -Push
```

The script does not create commits. The normal workflow is: create feature branch → commit → open PR → CI passes → merge/rebase into `main` (Portal) or `master` (Admin) → provider deploy follows the linked production branch.

## 1. Current deployment

| Component | Portal | Admin |
|---|---|---|
| GitHub repository / production branch | `AkaiShuichi711/myIU` / `main` | `AkaiShuichi711/myIU-admin` / `master` |
| Frontend | [myiu.pages.dev](https://myiu.pages.dev) — Cloudflare Pages | [myiu-admin.pages.dev](https://myiu-admin.pages.dev) — Cloudflare Pages |
| Backend | [myiu-portal-api.onrender.com](https://myiu-portal-api.onrender.com) — Render | [myiu-admin-api.onrender.com](https://myiu-admin-api.onrender.com) — Render |
| Health check | `/actuator/health` | `/actuator/health` |
| Database | Shared Neon PostgreSQL database | Shared Neon PostgreSQL database |
| File storage | Shared private Neon S3-compatible bucket | Same bucket and credential |

The frontends are static Vite builds. The backends are independent Spring Boot Docker services. Both connect to the same PostgreSQL database, but **only Portal owns and runs Flyway schema migrations**; Admin has `ddl-auto: none`.

### Request and file flow

```text
Browser ── HTTPS ──> Cloudflare Pages (Portal or Admin frontend)
   │                         │
   └──── HTTPS API calls ────┴──> Render (matching backend)
                                      ├──> Neon PostgreSQL
                                      └──> Neon Object Storage

Admin upload response URL ──> Portal API /api/storage/files/{filename}
```

Each frontend calls its matching API. Both backends use the same Neon database and object-storage bucket. The Admin API returns file URLs served through the Portal API, so Admin's `APP_BASE_URL` points to the Portal API, not the Admin API.

## 2. Hosting behavior and costs

- Both Render Blueprints specify the **Free** plan, Singapore region, and `autoDeployTrigger: commit`. Every commit to the linked production branch triggers a backend deploy.
- Cloudflare Pages is connected to each repository and can build/deploy frontend commits automatically. Pages and Render do not wait for GitHub Actions status with these triggers.
- Use pull requests and review the GitHub Actions result before merging. To make checks gate merges, configure GitHub branch protection after the checks are green.
- The first time this configuration is applied to existing Render services, sync/apply the updated Blueprint once in Render. After that, source and schema releases can be initiated with GitHub only.
- Render Free services can spin down after inactivity. The Admin login page requests its health endpoint as it opens to start waking the API while credentials are entered. This can reduce perceived delay, but does **not** make either API always-on or guarantee instant login.
- Neon compute may suspend when idle. Available quotas, free-tier rules, and billing policies can change. Check each provider's current plan and usage before making cost claims; do not assume that exceeding a quota remains free.
- This setup is a low-cost demo, not a production availability or recovery guarantee. Always-on hosting, backups, monitoring, and recovery procedures require separate planning.

Provider references: [Render Free services](https://render.com/docs/free), [Neon pricing](https://neon.com/pricing), [Cloudflare Pages plans](https://pages.cloudflare.com/).

## 3. Prerequisites

1. Access to both GitHub repositories, Render, Cloudflare, and the Neon project.
2. A Neon PostgreSQL database and a private Object Storage bucket on the production branch.
3. A Microsoft Entra app registration for Portal sign-in.
4. Production secrets generated and managed directly in Render and Neon.

### Secrets and database connection

- Never put credentials in Git, a frontend variable, a screenshot, or chat. Frontend build variables are public once bundled; `VITE_API_URL` is an API origin, not a secret.
- Use a Neon **pooled** PostgreSQL connection. Put the JDBC URL, username, and password in their separate Render variables. Do not put `user` or `password` query parameters in `DB_URL`. Preserve Neon-required TLS parameters such as `sslmode=require`.
- Use a strong, independently generated `JWT_SECRET` for each backend. The Portal and Admin JWT secrets are **separate** and do not need to match.
- Create a branch-scoped Neon Object Storage credential with only the required read/write access. Enter its access key and secret directly in each Render service; both services need the same bucket, endpoint, region, and credential. If a credential was exposed, revoke it and create a replacement.
- Do not use local `.env` values in Render. `localhost`, local database passwords, Windows paths, and sample/default passwords are not production configuration.

## 4. Configure Neon

Use the existing demo project and production branch, or provision equivalent resources:

1. Create/select the PostgreSQL database. Copy its pooled connection details, then form `DB_URL` as `jdbc:postgresql://<pooled-host>/<database>?sslmode=require` (include any additional TLS option Neon requires).
2. Create or select a **private** Object Storage bucket (the deployed demo uses `myiu-uploads`).
3. In the production branch's Storage/Connect settings, obtain the S3 endpoint and region.
4. Create an S3 credential scoped to that branch with Object Storage read/write access. Keep the one-time secret in a password manager and enter it only in Render.
5. Do not import a development database into the demo unless that is an intentional, backed-up migration.

## 5. Configure and deploy the Render backends

Create one Blueprint from each repository's root `render.yaml`:

| Service | Repository / branch | Blueprint |
|---|---|---|
| `myiu-portal-api` | `AkaiShuichi711/myIU` / `main` | Portal repository `render.yaml` |
| `myiu-admin-api` | `AkaiShuichi711/myIU-admin` / `master` | Admin repository `render.yaml` |

The Blueprints set the production Spring profile, `STORAGE_PROVIDER=s3`, the health path, Free plan, Singapore region, and deploy-after-checks behavior. Render provides `PORT`; do not hardcode a hosted port.

### Portal service variables

| Variable | Value/source |
|---|---|
| `DB_URL` | Neon pooled JDBC URL; no embedded username/password |
| `DB_USERNAME`, `DB_PASSWORD` | Neon database credentials |
| `JWT_SECRET` | New Portal-only secret, at least 256 bits |
| `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET`, `AZURE_TENANT_ID` | Portal's Microsoft Entra app registration |
| `APP_BASE_URL` | `https://myiu-portal-api.onrender.com` |
| `FRONTEND_URL` | `https://myiu.pages.dev` |
| `CORS_ALLOWED_ORIGINS` | `https://myiu.pages.dev` (origin only, no trailing slash) |
| `STORAGE_PROVIDER` | `s3` (set by Blueprint) |
| `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET` | Neon production Object Storage settings |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Replacement Neon branch-scoped credential |

### Admin service variables

| Variable | Value/source |
|---|---|
| `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | Same Neon database connection as Portal |
| `JWT_SECRET` | A new Admin-only secret, different from Portal's |
| `ADMIN_FRONTEND_URL` | `https://myiu-admin.pages.dev` (origin only) |
| `APP_BASE_URL` | `https://myiu-portal-api.onrender.com` because Portal serves uploaded-file URLs |
| `ADMIN_DEFAULT_EMAIL` | The initial administrator email |
| `ADMIN_DEFAULT_PASSWORD` | A new, strong, unique password; do not use a sample/default shared in chat |
| `ADMIN_DEFAULT_NAME` | Optional; Blueprint defaults to `Admin` |
| `STORAGE_PROVIDER` | `s3` (set by Blueprint) |
| `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET` | Same Neon production Object Storage settings as Portal |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Same replacement Neon credential as Portal |

The initial Admin user is seeded only when the Admin user table is empty. Configure its credentials before deploying; changing seed variables later does not update an already-created account. The Admin UI currently has no password-change flow, so plan and verify a secure operational reset process before using the deployment with real accounts.

### Deployment order

1. Configure and deploy Portal first. Its startup applies Flyway migrations to the shared database.
2. Verify Portal `/actuator/health` returns `{"status":"UP"}`.
3. Configure and deploy Admin against that same database. Admin does not run schema migrations.
4. Verify Admin `/actuator/health` returns `{"status":"UP"}`.

Both backend Dockerfiles limit JVM memory for small Render Free instances. Health endpoints expose status without health details and are intentionally reachable without a login.

## 6. Configure Cloudflare Pages

Create or update one Pages project for each repository:

| Setting | Portal | Admin |
|---|---|---|
| Repository / production branch | `AkaiShuichi711/myIU` / `main` | `AkaiShuichi711/myIU-admin` / `master` |
| Root directory | `frontend` | `frontend` |
| Build command | `npm ci && npm run build` | `npm ci && npm run build` |
| Build output directory | `dist` | `dist` |
| Production build variable | `VITE_API_URL=https://myiu-portal-api.onrender.com` | `VITE_API_URL=https://myiu-admin-api.onrender.com` |

Set `VITE_API_URL` to the corresponding public API origin. Vite embeds it at build time; rebuild/redeploy Pages after changing it. Never put database credentials, JWT secrets, or object-storage keys in Cloudflare Pages variables.

## 7. Configure Microsoft sign-in

Microsoft sign-in is used by **Portal**. In Microsoft Entra ID → App registrations → the Portal application → Authentication:

1. Add a **Web** platform redirect URI:
   `https://myiu-portal-api.onrender.com/login/oauth2/code/microsoft`
2. Set the same Portal API origin in Render `APP_BASE_URL`.
3. Set the Portal Pages origin in `FRONTEND_URL` and `CORS_ALLOWED_ORIGINS`.

The redirect URI is the backend callback, not the Portal Pages URL. A mismatch causes `AADSTS50011`.

Admin uses its own email/password login; `ADMIN_DEFAULT_EMAIL` is not a Portal user account. To enable Portal sign-in, create or activate a Portal user with the same Microsoft email through Admin.

## 8. Database changes and sample data

### Schema or production-data changes

Portal is the sole schema owner. Its production profile runs Flyway from `db/migration`; Admin uses `ddl-auto: none` and must not change the schema.

1. Add a **new forward-only** migration such as `backend/src/main/resources/db/migration/V13__add_example_column.sql`. Use the next unused schema version. Never edit or renumber a migration that has been applied to any shared database.
2. Test the migration against a disposable/local PostgreSQL database by starting Portal with the `local` profile. Hibernate uses `ddl-auto: validate`, so the application also checks that the resulting schema matches the entities.
3. For destructive changes, take a verified backup first. Prefer expand → backfill → deploy compatible code → contract in a later release; do not combine a destructive schema change with a frontend change that still expects the old schema.
4. Commit and merge the Portal change to `main` after reviewing CI. GitHub Actions runs independently; the Render `commit` trigger deploys the Portal API, whose startup applies pending Flyway migrations before the application serves traffic.
5. If Admin code depends on a new schema, deploy the Portal migration first, verify Portal health and the new behavior, then merge the Admin change to `master`. The Admin API never applies migrations.
6. Check the GitHub Actions and Render deployment status, then verify both health endpoints and the affected workflow. Do not manually edit Flyway history or run `flyway:clean` on Neon.

Routine production schema changes do **not** require opening Neon: Flyway runs on Portal startup. Open the Neon console only for database administration, backup/recovery, inspecting data, or changing database credentials/branch settings.

### Development seed data

- `db/seed/` is included only by Portal's `local` and `dev` profiles. The production profile excludes it; a production deploy never inserts sample/student seed records.
- Seed data deliberately does not fabricate an authenticated login session, GPS location, or uploaded binary file. Those require real user consent/activity or actual object-storage content.

For a local PostgreSQL already running, in PowerShell:

```powershell
Set-Location backend
$env:SPRING_PROFILES_ACTIVE = "local"
.\mvnw.cmd spring-boot:run
```

### Routine GitHub release

Work on a feature branch, open a pull request, and review GitHub Actions before merging. Since the Render trigger does not wait for CI, a merge to the production branch deploys even if a check is red.

| Repository | Production branch | GitHub checks | On successful merge |
|---|---|---|---|
| `AkaiShuichi711/myIU` | `main` | Portal frontend/backend CI | Cloudflare Pages builds Portal; Render deploys Portal API and applies pending schema migrations |
| `AkaiShuichi711/myIU-admin` | `master` | Admin frontend/backend build | Cloudflare Pages builds Admin; Render deploys Admin API |

After initial provider setup, there is no need to open Render, Cloudflare, or Neon for ordinary code/schema deployment. From a terminal, committing and pushing/merging to the connected GitHub production branch triggers deployments; GitHub Actions runs independently. Environment secrets and provider settings are intentionally not committed and still require their provider's secure settings/API workflow when they change.

Example from a feature branch in the Portal repository:

```powershell
git switch -c feat/add-student-field
git add backend/src/main/java backend/src/main/resources/db/migration
git commit -m "feat(db): add student field"
git push -u origin feat/add-student-field
```

Open a pull request to `main`, wait for GitHub Actions, then merge. For Admin, run the same flow in the separate `myIU-admin` repository with a pull request to `master`. The push to a feature branch does not deploy production. Do not commit `.env` files or credentials.

## 9. Verify both applications

1. Open both Pages URLs and confirm that the login pages load over HTTPS.
2. Check both Render `/actuator/health` endpoints; wait for `UP` if a Free service is waking.
3. Sign in to Admin using the configured initial Admin account.
4. Create/activate a Portal user with the exact email used by the Microsoft account; then test Portal sign-in.
5. Upload and download a small file through both applications. Confirm the same private Neon bucket is configured for both backends and that Admin-generated links use the Portal API.
6. Confirm CORS in browser developer tools if API calls fail. `VITE_API_URL` must match the correct API and each backend must allow its own frontend origin.

## 10. Release and troubleshooting

### Frontend update

Merge to the Pages-connected production branch after GitHub checks pass. Cloudflare builds the relevant frontend. Check its build log in Cloudflare or GitHub deployment status, then visit the Pages URL.

### Backend update

Render's `commit` trigger deploys the backend on a commit to the linked production branch. Do not merge a schema-dependent Admin release before the Portal migration has deployed.

### Common symptoms

| Symptom | Check |
|---|---|
| First request waits or returns a temporary 502 | Render Events/Logs and service health; Free services may need to wake. Admin login starts a health request on page load, but this is not an always-on guarantee. |
| `AADSTS50011` | Add the exact Portal backend callback URI as a Web redirect URI in the correct Entra app registration. |
| Portal says account is not provisioned | Create/activate the matching Microsoft email in Admin and assign the correct role. |
| Admin frontend reports a network/CORS error | Confirm Admin Pages `VITE_API_URL` points to Admin API and `ADMIN_FRONTEND_URL` exactly matches the Pages origin. Rebuild Pages after changing `VITE_API_URL`. |
| Uploaded file returns 404 | Confirm both services use the same S3 endpoint, region, bucket, and credential; Admin `APP_BASE_URL` must point to Portal API. |
| Backend fails during startup | Inspect Render logs and verify all required environment variables are present; do not paste secret values into logs, issues, or chat. |

## 11. Local development and database ownership

Local development remains separate from hosted deployment:

- Portal frontend/backend: `http://localhost:5173` / `http://localhost:8080`
- Admin frontend/backend: `http://localhost:3000` / `http://localhost:8081`
- Local file storage can use `STORAGE_PROVIDER=local` and `UPLOAD_DIR`; the hosted Render setup uses S3-compatible Neon Object Storage instead.

Flyway migrations live in `backend/src/main/resources/db/migration/` in the Portal repository. Only Portal applies them. Never run `flyway:clean` against a shared or production database.
