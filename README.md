# AutoCare TN

Vehicle owners manage their vehicles, run a guided diagnostic, find garages and mobile services and send them service requests. Providers handle those requests from their workspace.

- **Backend**: Java 25, Spring Boot 4.1, Spring Modulith (modular monolith with facades, ready to split into microservices), PostgreSQL, Redis, MinIO
- **Frontend**: Angular 22, TanStack Query, NgRx Signals, Signal Forms + Zod, Tailwind CSS 4

| Doc | What |
| --- | --- |
| [docs/MODULES.md](docs/MODULES.md) | Modules, classes, permissions, events ([class diagram](docs/diagrams/autocare_class_diagram.html)) |
| [docs/STACK.md](docs/STACK.md) | Versions, choices, and how the NestJS template features map here |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Task list to V1 and V2 |
| [backend/MODULE-STRUCTURE.md](backend/MODULE-STRUCTURE.md) | Where backend code goes |
| [frontend/FOLDER-STRUCTURE.md](frontend/FOLDER-STRUCTURE.md) | Where frontend code goes |
| [frontend/DESIGN-TOKENS.md](frontend/DESIGN-TOKENS.md) | Colors, typography, components |
| [CLAUDE.md](CLAUDE.md) | Rules for Claude Code |

## Getting started

Prerequisites: Docker, Node 24 + npm, JDK 25 (Temurin) for running the API outside Docker.

### One command

`scripts/dev.sh` (Linux, macOS) and `scripts\dev.cmd` (Windows) start and stop everything: the containers, the API and the web app. The API runs with Maven when JDK 25+ is installed, otherwise in Docker (force it with `--docker-api` / `-DockerApi`, or `--local-api` / `-LocalApi`). Logs and process ids go to `.dev/`; data volumes survive a stop.

| Linux / macOS | Windows | |
| --- | --- | --- |
| `./scripts/dev.sh start` | `scripts\dev.cmd start` | Start everything, wait until it answers, print the URLs |
| `./scripts/dev.sh stop` | `scripts\dev.cmd stop` | Stop the API, the web app and the containers |
| `./scripts/dev.sh stop --keep-infra` | `scripts\dev.cmd stop -KeepInfra` | Stop the API and the web app, keep Postgres, Redis, MinIO and Mailpit |
| `./scripts/dev.sh stop --force` | `scripts\dev.cmd stop -Force` | Also kill whatever still holds ports 8080 and 4200 |
| `./scripts/dev.sh restart` | `scripts\dev.cmd restart` | Stop, then start |
| `./scripts/dev.sh status` | `scripts\dev.cmd status` | What is running and answering |
| `./scripts/dev.sh logs web` | `scripts\dev.cmd logs web` | Follow the API (`api`, default) or web app log |

### Step by step

```bash
# 0. local settings: one .env for Docker Compose and Spring Boot (every value has a default)
cp .env.example .env

# 1. infrastructure: Postgres, Redis, MinIO, Mailpit
docker compose -f docker-compose.dev.yml up -d

# 2. API (or add --profile app to step 1 to run it in Docker)
cd backend && ./mvnw spring-boot:run

# 3. web
cd frontend && npm install && npm start
```

| URL | |
| --- | --- |
| http://localhost:4200 | Web app |
| http://localhost:8080/api/docs | Swagger UI |
| http://localhost:8025 | Mailpit (dev emails) |
| http://localhost:9001 | MinIO console (`autocare` / `autocare2026`) |
| http://localhost:8090 | Kafka UI (topics `autocare.events`, `assistant.events`) |
| http://localhost:8000/docs | AI service Swagger (`--profile app`; see `ai-service/README.md`) |

The `autocare` bucket is created automatically on API start.

### Configuration

| Where | What |
| --- | --- |
| `.env` (from `.env.example`) | Every setting as an environment variable: database, Redis, storage, mail, JWT secret, OAuth, SMS, Telegram. Read by Docker Compose and by Spring (`spring.config.import`); real environment variables win. Never committed. |
| `backend/src/main/resources/application.yaml` | Shared settings with local defaults (`${VAR:default}`). |
| `application-dev.yaml` / `application-prod.yaml` | Profile overrides. `prod` has no default for secrets, so a missing `JWT_SECRET`, database password or storage key stops the start-up. Choose with `SPRING_PROFILES_ACTIVE`. |
| `backend/src/test/resources/application-test.yaml` | Test profile, turned on by Surefire. |
| `frontend/src/environments/` | Public front-end values (`apiUrl`). |
| `frontend/proxy.conf.mjs` | Where `ng serve` forwards `/api` (`API_PROXY_TARGET`). |

The `autocare.*` settings are typed records (`JwtProperties`, `StorageProperties`, `OAuthProperties`...) validated at start-up, with IDE autocompletion from the configuration processor. ### Google sign-in

Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `.env` (a Google Cloud "Web application" OAuth client) and restart the API: the Google button then appears on the login and sign-up pages. In the Google Cloud console, add this **Authorized redirect URI** to the client: `{OAUTH_REDIRECT_BASE_URL}/auth/oauth/google/callback`, i.e. `http://localhost:4200/api/auth/oauth/google/callback` in dev (it goes through the Angular proxy so the session cookie lands on the web origin). Facebook and GitHub work the same way with their own keys.

If you open the web app on another origin (a second dev server on :4201, a phone on your LAN), add it to `CORS_ALLOWED_ORIGINS`.

### Dev account

The `dev` profile (default) seeds an admin on first start, set by `DEV_ADMIN_EMAIL` / `DEV_ADMIN_PASSWORD` (`autocare.dev.*` in `application-dev.yaml`):

| Email | Password | Roles |
| --- | --- | --- |
| admin@autocare.tn | Admin@123456 | USER, ADMIN |

Anyone can register a normal `USER` account from http://localhost:4200/register.

### Test accounts (demo data)

With `AUTOCARE_DEMO_ENABLED=true` the API creates ready-to-use accounts and 6 approved businesses on its first start (e-mail verified, onboarding done, services, prices and opening hours set). Pre-prod has it on; locally, add it to `.env` and restart the API. The list lives in [DemoData.java](backend/src/main/java/tn/autocare/shared/demo/DemoData.java).

**Password**: every demo account uses `AUTOCARE_DEMO_PASSWORD`.
- Locally: `Demo@123456` (the default).
- Pre-prod: ask the team. It is only in the server's `.env`, never in this public repository.

| Account | Who | Try |
| --- | --- | --- |
| `admin@demo.autocare.tn` | Admin | Backoffice: users, businesses to approve, catalog, helpdesk |
| `client@demo.autocare.tn` | Client (Sami Ben Ali) | Add a vehicle, diagnostic, search a garage, book, chat with Samir |
| `cliente@demo.autocare.tn` | Client (Amira Trabelsi) | A second client, to see two customers on one business |
| `garage.ennour@demo.autocare.tn` | Garage Ennour, Tunis | Vidange, freinage, suspension |
| `pneus.ariana@demo.autocare.tn` | Ariana Pneus Express, Ariana | Pneus and batterie, at home too |
| `clim.benarous@demo.autocare.tn` | Clim Auto Ben Arous, Mégrine | Climatisation, refroidissement |
| `sahel.auto@demo.autocare.tn` | Sahel Auto Service, Sousse | Electricité, freinage, vidange |
| `sfax.mecanique@demo.autocare.tn` | Sfax Mécanique Pro, Sfax | Suspension, vidange, refroidissement |
| `batterie.nabeul@demo.autocare.tn` | Cap Bon Batteries, Nabeul | Batterie and electricité at home, open Sundays |

A quick end-to-end test: sign in as `client@`, search "vidange" near Tunis, send a request to Garage Ennour; then sign in as `garage.ennour@` and answer it from the workspace.

**Pre-prod links**

| What | URL |
| --- | --- |
| Web app | https://autocare.meninx.tech |
| Backoffice | https://autocare.meninx.tech/admin/login (sign in as the admin) |
| API docs (Swagger) | https://api.autocare.meninx.tech |
| E-mails sent by pre-prod (Mailpit, password-protected) | https://mail.autocare.meninx.tech |

Every e-mail pre-prod sends (sign-up codes, password resets, invitations) lands in Mailpit, not in real inboxes. SMS codes are printed in the API log (`pm2 logs autocare-api` on the server).
