#!/usr/bin/env bash
# Deploy one release of AutoCare pre-prod. Runs on the server as user `autocare`.
#
#   bash /opt/autocare/deploy.sh <release-id> <archive.tar.gz>   unpack, switch, reload (CI does this)
#   bash /opt/autocare/deploy.sh rollback                         back to the previous release
#
# Archive layout (built by .github/workflows/preprod.yml):
#   api/app.jar   web/ (Angular build)   ai-service/ (app/, requirements.txt)   ecosystem.config.cjs
# If the new release is not healthy within 3 minutes, the previous one is put back.
set -euo pipefail

ROOT=/opt/autocare
ENV_FILE="$ROOT/shared/.env"
KEEP=5
cd "$ROOT"

# GitHub Actions and Jenkins both deploy here: one deploy at a time.
exec 9>"$ROOT/.deploy.lock"
if ! flock -w 900 9; then
  echo "Another deploy is still running after 15 minutes." >&2
  exit 1
fi

log() { printf '[deploy] %s\n' "$*"; }
env_value() { sed -n "s/^$1=//p" "$ENV_FILE" | tail -1 | sed -e "s/^['\"]//" -e "s/['\"]$//"; }

[[ -f "$ENV_FILE" ]] || { echo "Missing $ENV_FILE (see deploy/preprod/README.md)." >&2; exit 1; }
if grep -qE '^[A-Z_]+=(change-me|replace-me)' "$ENV_FILE"; then
  echo "$ENV_FILE still has change-me values: fill in the secrets first." >&2
  exit 1
fi

# The PM2 daemon must be the systemd one (pm2-autocare), so the memory/CPU caps apply.
if ! systemctl is-active --quiet pm2-autocare; then
  echo "The pm2-autocare service is not running. On the server: sudo systemctl start pm2-autocare" >&2
  exit 1
fi

API_PORT="$(env_value API_PORT)"; API_PORT="${API_PORT:-18080}"
AI_PORT="$(env_value AI_PORT)"; AI_PORT="${AI_PORT:-18000}"

infra_up() {
  log "Infrastructure (Docker)"
  docker compose --env-file "$ENV_FILE" -f "$ROOT/infra/docker-compose.yml" up -d --wait --wait-timeout 300
}

healthy() {
  for _ in $(seq 1 36); do
    if curl -fsS "http://127.0.0.1:$API_PORT/api/actuator/health" | grep -q '"UP"' &&
      curl -fsS "http://127.0.0.1:$AI_PORT/health" | grep -q '"UP"'; then
      return 0
    fi
    sleep 5
  done
  return 1
}

activate() {
  local release="$1"
  ln -sfn "releases/$release" current.tmp
  mv -Tf current.tmp current
  pm2 startOrReload "$ROOT/current/ecosystem.config.cjs" --update-env
  pm2 save >/dev/null
}

if [[ "${1:-}" == "rollback" ]]; then
  previous="$(ls -1t releases | grep -v '\.tar\.gz$' | grep -vx "$(basename "$(readlink -f current)")" | head -1 || true)"
  [[ -n "$previous" ]] || { echo "No previous release to roll back to." >&2; exit 1; }
  log "Rolling back to $previous"
  activate "$previous"
  healthy && log "Rolled back to $previous" || { log "Previous release is not healthy either"; exit 1; }
  exit 0
fi

RELEASE="${1:?release id}"
ARCHIVE="${2:?archive path}"
TARGET="releases/$RELEASE"
PREVIOUS="$(basename "$(readlink -f current 2>/dev/null || echo none)")"

log "Unpacking $RELEASE"
rm -rf "$TARGET"
mkdir -p "$TARGET"
tar -xzf "$ARCHIVE" -C "$TARGET"
rm -f "$ARCHIVE"

log "AI service: Python environment"
(cd "$TARGET/ai-service" && uv venv --quiet --python 3.13 .venv && uv pip install --quiet --python .venv/bin/python -r requirements.txt)

infra_up

log "Switching to $RELEASE (was $PREVIOUS)"
activate "$RELEASE"

if healthy; then
  log "Release $RELEASE is healthy"
else
  log "Release $RELEASE is NOT healthy: last API log lines"
  pm2 logs autocare-api --lines 40 --nostream || true
  if [[ "$PREVIOUS" != "none" && -d "releases/$PREVIOUS" ]]; then
    log "Putting $PREVIOUS back"
    activate "$PREVIOUS"
  fi
  exit 1
fi

# Keep the last releases for rollbacks.
ls -1t releases | grep -v '\.tar\.gz$' | tail -n +$((KEEP + 1)) | while read -r old; do
  [[ "$old" == "$RELEASE" ]] || rm -rf "releases/$old"
done
pm2 status
