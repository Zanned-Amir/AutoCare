# Pre-prod: https://autocare.meninx.tech

One server (`162.19.25.75`), one user `autocare`, three layers:

| Layer | Runs | Where |
|---|---|---|
| Nginx + Let's Encrypt | web app (static), HTTPS, proxies | `/etc/nginx/sites-available/autocare.conf` |
| PM2 (user `autocare`) | `autocare-api` (Spring, `java -jar`), `autocare-ai` (FastAPI, uvicorn) | `/opt/autocare/current/ecosystem.config.cjs` |
| Docker Compose | PostgreSQL, Redis, MinIO, Kafka, Mailpit (all on `127.0.0.1`) | `/opt/autocare/infra/docker-compose.yml` |

## Living next to other apps

The server is shared, so AutoCare stays in its own corner:

- **Files and processes**: user `autocare`, everything under `/opt/autocare`, its own PM2 daemon (`pm2-autocare` service).
- **Java**: private copy in `/opt/autocare/java`; the server's default `java` is not touched. Node is installed only if missing.
- **Memory / CPU**: the API and AI service share a systemd cap (`AUTOCARE_MEMORY_MAX`, default 2G, `CPUQuota` 200%, low CPU priority). Each Docker service has its own `mem_limit`/`cpus` (about 2.7G in total at most) and log files are capped.
- **Ports**: only `127.0.0.1` high ports (see `.env.example`); public traffic goes through Nginx on 80/443 as one more site.
- **Firewall**: rules are added only if ufw is already on; setup never turns it on.
- **Stops early** if ports 80/443 belong to another web server (Apache, Caddy, Traefik...).

One trade-off: `autocare` is in the `docker` group (needed by `deploy.sh`), which is root-equivalent on that host.

Check usage: `systemctl status pm2-autocare` (memory of API + AI) and `docker stats --no-stream`.

## Test accounts

Demo data is on (`AUTOCARE_DEMO_ENABLED=true`): admin, clients and 6 businesses, all with `AUTOCARE_DEMO_PASSWORD` from `shared/.env`. To change it, edit that line and restart the API (`pm2 restart autocare-api`): every demo account gets the new password at start-up. The list and what to try with each: [Test accounts](../../README.md#test-accounts-demo-data) in the main README.

## Hosts

| Host | What | Access |
|---|---|---|
| `autocare.meninx.tech` | Web app, and the API under `/api` (same origin keeps the login cookie first-party) | public |
| `api.autocare.meninx.tech` | Same API, for Swagger, mobile and partners | public |
| `s3.autocare.meninx.tech` | MinIO S3 (signed file links) | public, signed URLs |
| `mail.autocare.meninx.tech` | Mailpit: every e-mail pre-prod sends | basic auth (`admin` + password printed by setup) |

MinIO console and Kafka have no public host: use an SSH tunnel, e.g. `ssh -L 9001:127.0.0.1:59001 autocare@162.19.25.75` then http://localhost:9001.

## Deploys (GitHub Actions, `.github/workflows/preprod.yml`)

```
PR into main or preprod : API tests, web lint/tests/build, AI tests
push to main            : tests only
push to preprod         : tests, then deploy
Run workflow            : manual, deploys the selected branch; type "deploy" to confirm
```

Release `main` to pre-prod: `git push origin main:preprod` (or open a PR main -> preprod and merge it).
If the `preprod` environment has *Required reviewers*, the deploy also waits for Review deployments > Approve.

The deploy uploads one package (jar + web build + AI service), then `deploy.sh` on the server: Python env, infrastructure up, switch `/opt/autocare/current`, `pm2 reload`, health check. If the API or the AI service is not healthy within 3 minutes, the previous release is put back automatically.

## One-time setup

### 1. DNS (Namecheap > meninx.tech > Advanced DNS)

| Type | Host | Value |
|---|---|---|
| A | `autocare` | `162.19.25.75` |
| A | `*.autocare` | `162.19.25.75` |

### 2. Server

From your computer, copy the folder and run the setup as root (or a sudo user):

```bash
scp -r deploy/preprod ubuntu@162.19.25.75:/tmp/autocare-setup
ssh ubuntu@162.19.25.75
sudo CI_PUBKEY="<contents of the CI public key>" ADMIN_PUBKEY="<your public key>" \
     ACME_EMAIL=you@meninx.tech AUTOCARE_MEMORY_MAX=2G bash /tmp/autocare-setup/setup-server.sh
```

It is safe to run again (for example once DNS is ready, to get the certificate). Then, as `autocare`:

```bash
sudo -u autocare nano /opt/autocare/shared/.env      # every change-me, LLM_API_KEY
sudo -u autocare docker compose --env-file /opt/autocare/shared/.env -f /opt/autocare/infra/docker-compose.yml up -d --wait
```

CI key pair (made once, on your computer): `ssh-keygen -t ed25519 -N "" -f autocare_ci -C gha-autocare`. The `.pub` goes in `CI_PUBKEY`, the private file in the GitHub secret below.

### 3. GitHub (repository Settings)

**Environments > New environment `preprod`**: tick *Required reviewers* and add yourself. Optionally limit *Deployment branches* to `preprod` (add `main` too if you deploy it by hand with Run workflow).

**Secrets and variables > Actions** (repository or `preprod` environment secrets):

| Secret | Value |
|---|---|
| `PREPROD_SSH_HOST` | `162.19.25.75` |
| `PREPROD_SSH_USER` | `autocare` |
| `PREPROD_SSH_KEY` | the private CI key (whole file) |
| `PREPROD_SSH_KNOWN_HOSTS` | optional: output of `ssh-keyscan 162.19.25.75` (safer than scanning at each deploy) |

## Day to day (as `autocare`)

```bash
pm2 status                       # API and AI service
pm2 logs autocare-api            # API log (SMS codes appear here with SMS_PROVIDER=log)
pm2 logs autocare-ai
pm2 reload autocare-api          # after editing shared/.env: pm2 startOrReload /opt/autocare/current/ecosystem.config.cjs --update-env
bash /opt/autocare/deploy.sh rollback          # back to the previous release
docker compose --env-file /opt/autocare/shared/.env -f /opt/autocare/infra/docker-compose.yml ps
cat /opt/autocare/current/web/version.txt      # commit that is live
```

The last 5 releases stay in `/opt/autocare/releases/`.
