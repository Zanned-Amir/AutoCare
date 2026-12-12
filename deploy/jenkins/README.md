# Jenkins CI/CD (ICA project)

Jenkins is a second CI/CD next to GitHub Actions. Both deploy the same pre-prod, https://autocare.meninx.tech, with the same script ([deploy/preprod/deploy.sh](../preprod/deploy.sh)). The script takes a lock, so two deploys never run at once.

| | GitHub Actions | Jenkins |
|---|---|---|
| Definition | [.github/workflows/preprod.yml](../../.github/workflows/preprod.yml) | [Jenkinsfile](../../Jenkinsfile) |
| Runs on | GitHub runners | the server, in Docker |
| Triggered by | push to `preprod` | push to `main` (GitHub webhook, `githubPush()`) |
| Extra | approval on the `preprod` environment | SonarQube + Quality Gate, Docker Hub images, functional tests |

## Where it runs

| What | URL | Login |
|---|---|---|
| Jenkins | https://jenkins.autocare.meninx.tech | `admin` + `JENKINS_ADMIN_PASSWORD` |
| SonarQube | https://sonar.autocare.meninx.tech | `admin` + `SONAR_ADMIN_PASSWORD` |

Both passwords are in `/opt/autocare/ci/.env` on the server (mode 600, never committed).

## Pipeline

```
git push (main)
   │  GitHub webhook → https://jenkins.autocare.meninx.tech/github-webhook/
   ▼
Checkout → Build → Unit tests → Integration tests → SonarQube → Quality Gate
   → Package → Build images → Push Docker Hub → Deploy → Functional tests
```

| Stage | What it does | Report |
|---|---|---|
| Checkout | `checkout scm`; image tag = `<build number>-<commit>` | |
| Build | `./mvnw clean compile test-compile` (Java 25) | |
| Unit tests | `./mvnw test`: JUnit 5 + Mockito, no Spring, no Docker | JUnit |
| Integration tests | `./mvnw verify -DskipUTs=true`: `@Tag("integration")`, whole app on Testcontainers (PostgreSQL, Redis, MinIO, Mailpit), profile `test`. JaCoCo merges unit + integration coverage and fails under 70 % of lines | JUnit, JaCoCo (coverage plugin + HTML) |
| SonarQube | `./mvnw sonar:sonar`, coverage from `target/site/jacoco/jacoco.xml` | SonarQube |
| Quality Gate | `waitForQualityGate abortPipeline: true` (SonarQube calls back `/sonarqube-webhook/`) | |
| Package | `./mvnw package -DskipTests`, jar archived | artifact |
| Build images | multi-stage [backend/Dockerfile](../../backend/Dockerfile) and [frontend/Dockerfile](../../frontend/Dockerfile) | |
| Push Docker Hub | `docker login` with an Access Token, push `autocare-api` and `autocare-web` as `<build>-<commit>` (immutable) and `latest` | Docker Hub |
| Deploy | release package taken out of the pushed images (`docker cp`), sent over SSH, `deploy.sh`: `docker compose up -d` for the infrastructure, PM2 reload for the API and AI service, health check, automatic rollback | |
| Functional tests | `./mvnw test -Pfunctional` against the live site: health, a visitor finds a garage for a service, a client signs in and reads their account | JUnit |

Measured locally: 35 unit tests, 85 integration tests, line coverage 86 %.

## Secrets

Never in the repository. They live in `/opt/autocare/ci/.env` and `secrets/` on the server and become **Jenkins Credentials** through [casc.yaml](casc.yaml) (Configuration as Code). The Jenkinsfile only uses them through `withCredentials`, `sshagent` and `withSonarQubeEnv`.

| Credential id | Type | Used by |
|---|---|---|
| `dockerhub` | user + Access Token | Build images, Push, Deploy |
| `sonar-token` | secret text | SonarQube analysis |
| `preprod-ssh` | SSH key of the `autocare` user | Deploy |
| `demo-password` | secret text | Functional tests |

## Files

| File | Role |
|---|---|
| [Dockerfile](Dockerfile) | Jenkins LTS + Docker CLI + Java 25 + plugins + configuration |
| [plugins.txt](plugins.txt) | Jenkins plugins |
| [casc.yaml](casc.yaml) | admin user, credentials, SonarQube server, the `autocare` job with its `githubPush()` trigger |
| [docker-compose.yml](docker-compose.yml) | Jenkins, SonarQube and its PostgreSQL, ports on 127.0.0.1 only |
| [nginx/autocare-ci.conf](nginx/autocare-ci.conf) | HTTPS for the two hosts |

## Setup on the server (done once)

```bash
# files in /opt/autocare/ci, owned by autocare; .env from the values below
cd /opt/autocare/ci
docker compose --env-file .env up -d --build
```

`.env` keys: `JENKINS_ADMIN_PASSWORD`, `JENKINS_BRANCH` (default `main`), `SONAR_DB_PASSWORD`, `SONAR_ADMIN_PASSWORD`, `SONAR_TOKEN`, `DOCKER_GID` (group id of `docker` on the host), `DEMO_PASSWORD`, `DOCKERHUB_USER`, `DOCKERHUB_TOKEN`. The deploy key is `secrets/preprod_ssh_key` (its `.pub` is in `/home/autocare/.ssh/authorized_keys`).

After changing `.env`: `docker compose --env-file .env up -d jenkins` (the credentials are reloaded at start).

**GitHub webhook** (repository Settings → Webhooks → Add webhook): Payload URL `https://jenkins.autocare.meninx.tech/github-webhook/`, content type `application/json`, event *Just the push event*.

**Docker Hub**: Account settings → Personal access tokens → *Read & Write* token, then `DOCKERHUB_USER` and `DOCKERHUB_TOKEN` in `.env`.

## Running the containers yourself

[deploy/docker/docker-compose.yml](../docker/docker-compose.yml) runs the images from Docker Hub on any Docker host (Docker Desktop included): web, API, PostgreSQL (volume, health check, no port on the host), Redis and Mailpit, on two networks (`public`, and `data` which is internal). Passwords come from an untracked `.env` ([.env.example](../docker/.env.example)).
