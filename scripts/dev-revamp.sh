#!/usr/bin/env bash
# De nieuwe server (server/index.js) lokaal voor ontwikkelen (M0-09), naast de oude dev-server op 3100.
# Gebruik:  scripts/dev-revamp.sh [poort]        (standaard 3101)
#
# - MariaDB: draait er al een op de socket ($OW_DEV_DIR/mysql.sock, standaard /tmp/claude-0/ow-dev), dan wordt die
#   gebruikt; er start nooit een tweede. Draait er geen, dan start dit script er een in die map (zoals dev-local.sh) en
#   stopt hem weer als de server stopt.
# - Database: onderwereld_revamp (wordt aangemaakt als hij er niet is), daarna de migraties. onderwereld_dev blijft ongemoeid.
# - Geheimen: een eigen bestand $OW_DEV_DIR/revamp.env (rechten 600) met OW_GEHEIM, OW_SLEUTEL en OW_CASINO_SLEUTEL; bestaat
#   het niet, dan maakt dit script het met willekeurige waarden. De inhoud wordt nooit afgedrukt.
# - Log: $OW_DEV_DIR/revamp.log. Stoppen: Ctrl+C (of het proces van dit script stoppen); alleen wat dit script startte stopt.
set -u
PORT="${1:-3101}"
DEV_DIR="${OW_DEV_DIR:-/tmp/claude-0/ow-dev}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SOCK="$DEV_DIR/mysql.sock"
DATA="$DEV_DIR/data"
ENVF="$DEV_DIR/revamp.env"
LOG="$DEV_DIR/revamp.log"
DB=onderwereld_revamp

case "$PORT" in 3100|3199) echo "Poort $PORT is van de oude dev-server of de testserver; kies 3101 of een poort boven 3200."; exit 1;; esac
mkdir -p "$DEV_DIR"

# geheimen: eigen bestand, 600, nooit afdrukken
umask 077
if [ ! -f "$ENVF" ]; then
  g() { head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n'; }
  printf 'OW_GEHEIM=%s\nOW_SLEUTEL=%s\nOW_CASINO_SLEUTEL=%s\n' "$(g)" "$(g)" "$(g)" > "$ENVF"
fi
chmod 600 "$ENVF"
set -a
# shellcheck disable=SC1090
. "$ENVF"
set +a

# MariaDB: bestaande gebruiken, anders zelf starten
DBPID=""
if mysqladmin --socket="$SOCK" -uroot ping >/dev/null 2>&1; then
  echo "MariaDB draait al op $SOCK; die wordt gebruikt."
else
  if [ ! -d "$DATA/mysql" ]; then
    mariadb-install-db --user="$(id -un)" --datadir="$DATA" --auth-root-authentication-method=normal >/dev/null 2>&1 \
      || { echo "mariadb-install-db mislukt"; exit 1; }
  fi
  mariadbd --user="$(id -un)" --datadir="$DATA" --socket="$SOCK" --skip-networking \
    --pid-file="$DEV_DIR/mysql.pid" --log-error="$DEV_DIR/mysql.log" --innodb-buffer-pool-size=64M --skip-name-resolve &
  DBPID=$!
  for _ in $(seq 1 60); do mysqladmin --socket="$SOCK" -uroot ping >/dev/null 2>&1 && break; sleep 0.5; done
  mysqladmin --socket="$SOCK" -uroot ping >/dev/null 2>&1 || { echo "MariaDB start niet; zie $DEV_DIR/mysql.log"; kill "$DBPID" 2>/dev/null; exit 1; }
  echo "MariaDB gestart op $SOCK (stopt mee met dit script)."
fi

mysql --socket="$SOCK" -uroot -e "CREATE DATABASE IF NOT EXISTS \`$DB\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci" \
  || { echo "Database $DB aanmaken mislukt"; [ -n "$DBPID" ] && kill "$DBPID"; exit 1; }

export NODE_ENV=development OW_DEV=1 OW_TEST=0 PORT="$PORT" OW_HOST=127.0.0.1 \
  OW_DB_SOCKET="$SOCK" OW_DB_GEBRUIKER=root OW_DB_NAAM="$DB" OW_SITE_URL="http://127.0.0.1:$PORT"
unset MYSQL_URL OW_DB_URL JWT_SECRET

cd "$ROOT" || exit 1
node server/db/migreer.js || { echo "Migreren mislukt"; [ -n "$DBPID" ] && kill "$DBPID"; exit 1; }

node server/index.js > "$LOG" 2>&1 &
NODEPID=$!
stop() {
  kill "$NODEPID" 2>/dev/null; wait "$NODEPID" 2>/dev/null
  if [ -n "$DBPID" ]; then mysqladmin --socket="$SOCK" -uroot shutdown >/dev/null 2>&1 || kill "$DBPID" 2>/dev/null; wait "$DBPID" 2>/dev/null; fi
  echo "Gestopt."
}
trap 'stop; exit 0' INT TERM
for _ in $(seq 1 60); do curl -fs "http://127.0.0.1:$PORT/api/gezond" >/dev/null 2>&1 && break; kill -0 "$NODEPID" 2>/dev/null || break; sleep 0.25; done
if curl -fs "http://127.0.0.1:$PORT/api/gezond" >/dev/null 2>&1; then
  echo "Nieuwe server: http://127.0.0.1:$PORT  (database $DB, log: $LOG)"
  echo "Verhaal: registreer op /registreren en open /verhaal/start."
else
  echo "Server werd niet gezond; laatste regels van $LOG:"; tail -n 15 "$LOG"
fi
wait "$NODEPID"
stop
