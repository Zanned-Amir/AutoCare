#!/usr/bin/env bash
# One-time (and re-runnable) setup of the AutoCare pre-prod server. Run as root from a checkout
# of the repo, or after copying deploy/preprod/ to the server:
#
#   sudo CI_PUBKEY="ssh-ed25519 AAAA... gha" ACME_EMAIL=you@meninx.tech bash setup-server.sh
#
# What it does (skips what is already there; written to live next to other apps on the server):
#   - packages: Docker + compose, Nginx, Certbot, Node.js + PM2, uv (Python) only when missing
#   - Java 25 in /opt/autocare/java (private: the server's default `java` is not changed)
#   - user `autocare` (no password, SSH key only) that owns /opt/autocare and runs PM2
#   - caps: PM2 apps share AUTOCARE_MEMORY_MAX (default 2G) and get a low CPU priority;
#     Docker services have their own limits in docker-compose.yml
#   - firewall: adds SSH/80/443 rules only if ufw is already on (never turns it on by itself)
#   - Nginx site + Let's Encrypt certificate for the four hosts (once DNS points here)
#   - basic-auth password for mail.autocare.meninx.tech (printed once)
#
# Optional: AUTOCARE_MEMORY_MAX=3G  AUTOCARE_CPU_QUOTA=200%  ADMIN_PUBKEY="ssh-ed25519 ..."
set -euo pipefail

APP_USER=autocare
ROOT=/opt/autocare
DOMAIN=autocare.meninx.tech
HOSTS=("$DOMAIN" "api.$DOMAIN" "s3.$DOMAIN" "mail.$DOMAIN")
HERE="$(cd "$(dirname "$0")" && pwd)"
ACME_EMAIL="${ACME_EMAIL:-admin@meninx.tech}"
MEMORY_MAX="${AUTOCARE_MEMORY_MAX:-2G}"
CPU_QUOTA="${AUTOCARE_CPU_QUOTA:-200%}"

say() { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }
[[ $EUID -eq 0 ]] || { echo "Run as root (sudo)." >&2; exit 1; }
. /etc/os-release
[[ "${ID:-}" == "ubuntu" || "${ID:-}" == "debian" ]] || echo "Warning: written for Ubuntu/Debian, found ${PRETTY_NAME:-unknown}."

# Ports 80/443 must be free or already Nginx: this setup adds a site to Nginx, it does not replace
# another web server.
for p in 80 443; do
  owner="$(ss -ltnpH "sport = :$p" 2>/dev/null | grep -o 'users:(("[^"]*' | head -1 | cut -d'"' -f2 || true)"
  if [[ -n "$owner" && "$owner" != "nginx" ]]; then
    echo "Port $p is used by '$owner', not Nginx. Stop here: put AutoCare behind that server instead." >&2
    exit 1
  fi
done

say "Base packages"
export DEBIAN_FRONTEND=noninteractive
# Only what is missing: installed packages (Nginx serving other sites...) are not upgraded.
missing_pkgs=()
for pkg in ca-certificates curl gnupg nginx certbot apache2-utils jq; do
  dpkg-query -W -f='${Status}' "$pkg" 2>/dev/null | grep -q 'install ok installed' || missing_pkgs+=("$pkg")
done
if (( ${#missing_pkgs[@]} )); then
  apt-get update -q
  apt-get install -yq --no-upgrade "${missing_pkgs[@]}"
fi

if ! command -v docker >/dev/null; then
  say "Docker"
  curl -fsSL https://get.docker.com | sh
fi
systemctl enable --now docker

if [[ ! -x "$ROOT/java/bin/java" ]]; then
  say "Java 25 (private, in $ROOT/java)"
  case "$(uname -m)" in x86_64) arch=x64 ;; aarch64) arch=aarch64 ;; *) echo "Unsupported CPU $(uname -m)" >&2; exit 1 ;; esac
  install -d -m 0755 "$ROOT" "$ROOT/java"
  curl -fsSL "https://api.adoptium.net/v3/binary/latest/25/ga/linux/$arch/jre/hotspot/normal/eclipse" |
    tar -xz -C "$ROOT/java" --strip-components=1
  "$ROOT/java/bin/java" -version
fi

# Node is only installed when missing, so an existing Node used by other apps is not upgraded.
if ! command -v node >/dev/null; then
  say "Node.js 22 (for PM2)"
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -yq nodejs
fi
command -v pm2 >/dev/null || npm install -g pm2@latest

if ! command -v uv >/dev/null; then
  say "uv (Python for the AI service)"
  curl -LsSf https://astral.sh/uv/install.sh | env UV_INSTALL_DIR=/usr/local/bin UV_NO_MODIFY_PATH=1 sh
fi

say "User $APP_USER and $ROOT"
if ! id "$APP_USER" >/dev/null 2>&1; then
  adduser --disabled-password --gecos "AutoCare pre-prod" "$APP_USER"
fi
# Docker group = root-equivalent; acceptable on a server dedicated to this stack.
usermod -aG docker "$APP_USER"
install -d -o "$APP_USER" -g "$APP_USER" -m 0755 "$ROOT" "$ROOT/releases" "$ROOT/infra"
chown -R "$APP_USER:$APP_USER" "$ROOT/java"
install -d -o "$APP_USER" -g "$APP_USER" -m 0700 "$ROOT/shared"
install -d -o "$APP_USER" -g "$APP_USER" -m 0700 "/home/$APP_USER/.ssh"
touch "/home/$APP_USER/.ssh/authorized_keys"
for key in "${CI_PUBKEY:-}" "${ADMIN_PUBKEY:-}"; do
  if [[ -n "$key" ]] && ! grep -qF "$key" "/home/$APP_USER/.ssh/authorized_keys"; then
    echo "$key" >>"/home/$APP_USER/.ssh/authorized_keys"
  fi
done
chown "$APP_USER:$APP_USER" "/home/$APP_USER/.ssh/authorized_keys"
chmod 600 "/home/$APP_USER/.ssh/authorized_keys"

# deploy.sh and the compose file live next to the stack; CI refreshes them on every deploy.
install -o "$APP_USER" -g "$APP_USER" -m 0755 "$HERE/deploy.sh" "$ROOT/deploy.sh"
install -o "$APP_USER" -g "$APP_USER" -m 0644 "$HERE/docker-compose.yml" "$ROOT/infra/docker-compose.yml"
if [[ ! -f "$ROOT/shared/.env" ]]; then
  install -o "$APP_USER" -g "$APP_USER" -m 0600 "$HERE/.env.example" "$ROOT/shared/.env"
  echo "Created $ROOT/shared/.env from the example: fill in the secrets before the first deploy."
fi

say "PM2 starts with the server (user $APP_USER)"
env PATH="$PATH:/usr/bin" pm2 startup systemd -u "$APP_USER" --hp "/home/$APP_USER" >/dev/null
# Everything PM2 runs (API + AI service) shares one memory cap and yields CPU to the other apps.
install -d "/etc/systemd/system/pm2-$APP_USER.service.d"
cat >"/etc/systemd/system/pm2-$APP_USER.service.d/limits.conf" <<EOF
[Service]
MemoryMax=$MEMORY_MAX
MemorySwapMax=0
CPUQuota=$CPU_QUOTA
CPUWeight=50
Nice=5
EOF
systemctl daemon-reload
systemctl enable "pm2-$APP_USER" >/dev/null 2>&1 || true
# Start it now so the PM2 daemon lives inside these limits (not in a login session).
systemctl start "pm2-$APP_USER"

if command -v ufw >/dev/null && ufw status | grep -q '^Status: active'; then
  say "Firewall (ufw is on: adding SSH, 80, 443)"
  ufw allow OpenSSH >/dev/null
  ufw allow 'Nginx Full' >/dev/null
else
  say "Firewall: ufw is off, left as it is (turning it on could block your other apps)"
fi

say "Nginx"
install -d /var/www/certbot
install -m 0644 "$HERE"/nginx/snippets/*.conf /etc/nginx/snippets/
if [[ ! -f /etc/nginx/autocare.htpasswd ]]; then
  MAIL_PASSWORD="$(openssl rand -base64 18 | tr -d '/+=' | cut -c1-20)"
  htpasswd -bcB /etc/nginx/autocare.htpasswd admin "$MAIL_PASSWORD" >/dev/null
  chown root:www-data /etc/nginx/autocare.htpasswd
  chmod 640 /etc/nginx/autocare.htpasswd
  echo "mail.$DOMAIN login: admin / $MAIL_PASSWORD   (shown once, keep it)"
fi

certificate=/etc/letsencrypt/live/$DOMAIN/fullchain.pem
if [[ ! -f "$certificate" ]]; then
  ip="$(curl -fsS4 https://api.ipify.org || true)"
  missing=()
  for host in "${HOSTS[@]}"; do
    [[ "$(getent ahostsv4 "$host" | awk 'NR==1{print $1}')" == "$ip" ]] || missing+=("$host")
  done
  if (( ${#missing[@]} )); then
    echo "DNS not ready for: ${missing[*]} (should point to $ip). Add the records, then run this script again."
    # Serve HTTP only so the challenge works once DNS is in place.
    cat >/etc/nginx/sites-available/autocare.conf <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name ${HOSTS[*]};
    location /.well-known/acme-challenge/ { root /var/www/certbot; }
    location / { return 503 "AutoCare pre-prod: certificate not issued yet\n"; }
}
EOF
    ln -sf /etc/nginx/sites-available/autocare.conf /etc/nginx/sites-enabled/autocare.conf
    nginx -t
    systemctl reload nginx
    exit 0
  fi
  # HTTP-only site for the first challenge.
  cat >/etc/nginx/sites-available/autocare.conf <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name ${HOSTS[*]};
    location /.well-known/acme-challenge/ { root /var/www/certbot; }
}
EOF
  ln -sf /etc/nginx/sites-available/autocare.conf /etc/nginx/sites-enabled/autocare.conf
  nginx -t
  systemctl reload nginx
  domains=()
  for host in "${HOSTS[@]}"; do domains+=(-d "$host"); done
  certbot certonly --webroot -w /var/www/certbot --cert-name "$DOMAIN" "${domains[@]}" \
    --email "$ACME_EMAIL" --agree-tos --non-interactive \
    --deploy-hook "systemctl reload nginx"
fi

install -m 0644 "$HERE/nginx/autocare.conf" /etc/nginx/sites-available/autocare.conf
ln -sf /etc/nginx/sites-available/autocare.conf /etc/nginx/sites-enabled/autocare.conf
# Never leave a broken site enabled: other sites on this Nginx could not reload any more.
if ! nginx -t; then
  rm -f /etc/nginx/sites-enabled/autocare.conf
  echo "Nginx rejected autocare.conf: site disabled, other sites untouched." >&2
  exit 1
fi
systemctl reload nginx

say "Done"
cat <<EOF
Next:
  1. Fill in $ROOT/shared/.env (secrets, LLM key), as $APP_USER: sudo -u $APP_USER nano $ROOT/shared/.env
  2. Start the infrastructure once: sudo -u $APP_USER docker compose --env-file $ROOT/shared/.env -f $ROOT/infra/docker-compose.yml up -d --wait
  3. Push to main and approve the deploy in GitHub (see deploy/preprod/README.md).
EOF
