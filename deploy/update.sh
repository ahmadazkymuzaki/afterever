#!/usr/bin/env bash
# EverAfter self-update, started by Super Admin → Sistem & Update → "Update Sekarang".
# Runs detached from the web process so it survives `pm2 reload` of that same process.
#
# Usage: deploy/update.sh <status-json-path> <log-path> <branch>
set -uo pipefail

STATUS_FILE="$1"
LOG_FILE="$2"
BRANCH="$3"
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$APP_DIR" || exit 1

STARTED_AT="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
FROM_COMMIT="$(git rev-parse HEAD 2>/dev/null || echo unknown)"

write_status() {
  # $1 = state (running|success|failed), $2 = step label, $3 = message
  local finished=""
  if [ "$1" != "running" ]; then finished="$(date -u +%Y-%m-%dT%H:%M:%SZ)"; fi
  local to_commit
  to_commit="$(git rev-parse HEAD 2>/dev/null || echo unknown)"
  local msg="${3//\"/\'}"
  printf '{"state":"%s","step":"%s","message":"%s","startedAt":"%s","finishedAt":"%s","fromCommit":"%s","toCommit":"%s","branch":"%s"}\n' \
    "$1" "$2" "$msg" "$STARTED_AT" "$finished" "$FROM_COMMIT" "$to_commit" "$BRANCH" > "$STATUS_FILE.tmp"
  mv -f "$STATUS_FILE.tmp" "$STATUS_FILE"
}

run_step() {
  # $1 = step label, rest = command
  local label="$1"; shift
  write_status running "$label" ""
  echo "" >> "$LOG_FILE"
  echo "==> [$(date '+%H:%M:%S')] $label" >> "$LOG_FILE"
  echo "\$ $*" >> "$LOG_FILE"
  if ! "$@" >> "$LOG_FILE" 2>&1; then
    echo "!! Langkah gagal: $label" >> "$LOG_FILE"
    write_status failed "$label" "Langkah '$label' gagal. Lihat log untuk detail."
    exit 1
  fi
}

echo "EverAfter update dimulai $STARTED_AT (branch $BRANCH, dari $FROM_COMMIT)" > "$LOG_FILE"

run_step "Menarik kode terbaru (git pull)" git pull --ff-only origin "$BRANCH"
run_step "Memasang dependensi (npm ci)" npm ci --include=dev --no-audit --no-fund
run_step "Menjalankan migrasi database" npx prisma migrate deploy
run_step "Membangun aplikasi (next build)" npm run build

if command -v pm2 >/dev/null 2>&1; then
  # Report success before the reload: the reload restarts the process that serves the status API.
  write_status success "Memuat ulang aplikasi (pm2)" "Update selesai. Aplikasi sedang dimuat ulang."
  echo "" >> "$LOG_FILE"
  echo "==> [$(date '+%H:%M:%S')] Memuat ulang aplikasi (pm2 reload)" >> "$LOG_FILE"
  pm2 reload ecosystem.config.cjs --update-env >> "$LOG_FILE" 2>&1 || {
    echo "!! pm2 reload gagal" >> "$LOG_FILE"
    write_status failed "Memuat ulang aplikasi (pm2)" "Build berhasil, tetapi pm2 reload gagal. Restart manual diperlukan."
    exit 1
  }
  echo "Selesai." >> "$LOG_FILE"
else
  echo "PM2 tidak ditemukan — restart server secara manual untuk memakai versi baru." >> "$LOG_FILE"
  write_status success "Selesai (restart manual)" "Build berhasil. PM2 tidak ditemukan, restart server secara manual."
fi
