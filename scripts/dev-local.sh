#!/usr/bin/env bash
# Lokaal draaien met een eigen MariaDB (alleen voor ontwikkelen en testen, nooit tegen live).
# Gebruik:  scripts/dev-local.sh [poort]        (standaard 3100)
# De database staat in $DEV_DIR (standaard /tmp/onderwereld-dev); weggooien = schone start.
# Stoppen: mysqladmin --socket=$DEV_DIR/mysql.sock -uroot shutdown  (de server stopt dan vanzelf mee)
set -u
PORT="${1:-3100}"
DEV_DIR="${DEV_DIR:-/tmp/onderwereld-dev}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p "$DEV_DIR"
SOCK="$DEV_DIR/mysql.sock"
DATA="$DEV_DIR/data"

if [ ! -f "$DEV_DIR/env" ]; then
  # eigen sleutels per machine; dit bestand blijft buiten de repo
  PASS="$(head -c 18 /dev/urandom | base64 | tr -dc 'a-zA-Z0-9' | head -c 20)"
  SECRET="$(head -c 36 /dev/urandom | base64 | tr -dc 'a-zA-Z0-9' | head -c 40)"
  printf 'DEV_DB_PASS=%s\nJWT_SECRET=%s\n' "$PASS" "$SECRET" > "$DEV_DIR/env"
  chmod 600 "$DEV_DIR/env"
fi
# shellcheck disable=SC1091
. "$DEV_DIR/env"

if [ ! -d "$DATA/mysql" ]; then
  mariadb-install-db --user="$(id -un)" --datadir="$DATA" --auth-root-authentication-method=normal >/dev/null 2>&1 || { echo "mariadb-install-db mislukt"; exit 1; }
fi

mariadbd --user="$(id -un)" --datadir="$DATA" --socket="$SOCK" --port=3307 --bind-address=127.0.0.1 \
  --pid-file="$DEV_DIR/mysql.pid" --log-error="$DEV_DIR/mysql.log" --innodb-buffer-pool-size=64M --skip-name-resolve &
DBPID=$!

for i in $(seq 1 60); do mysqladmin --socket="$SOCK" -uroot ping >/dev/null 2>&1 && break; sleep 0.5; done
mysql --socket="$SOCK" -uroot <<SQL
CREATE DATABASE IF NOT EXISTS onderwereld_dev CHARACTER SET utf8mb4;
CREATE USER IF NOT EXISTS 'dev'@'127.0.0.1' IDENTIFIED BY '$DEV_DB_PASS';
ALTER USER 'dev'@'127.0.0.1' IDENTIFIED BY '$DEV_DB_PASS';
GRANT ALL ON onderwereld_dev.* TO 'dev'@'127.0.0.1';
FLUSH PRIVILEGES;
SQL

cd "$ROOT" || exit 1
MYSQL_URL="mysql://dev:$DEV_DB_PASS@127.0.0.1:3307/onderwereld_dev" JWT_SECRET="$JWT_SECRET" PORT="$PORT" \
  ADMIN_USERS="${ADMIN_USERS:-beheer}" node server.js > "$DEV_DIR/server.log" 2>&1 &
NODEPID=$!
echo "Lokaal: http://127.0.0.1:$PORT  (database in $DEV_DIR, log: $DEV_DIR/server.log)"

# loopt tot de database stopt; daarna de server netjes afsluiten
wait "$DBPID"
kill "$NODEPID" 2>/dev/null
wait "$NODEPID" 2>/dev/null
echo "Gestopt."
