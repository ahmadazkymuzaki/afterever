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

# Use a writable project-local npm cache so panels like aaPanel (/www/server/nodejs/cache)
# never fail with EACCES when running under a non-root web user (e.g. www).
export NPM_CONFIG_CACHE="$APP_DIR/storage/.npm-cache"
mkdir -p "$NPM_CONFIG_CACHE"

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

# Ignore chmod-only fileMode diffs commonly introduced by hosting panels (aaPanel / cPanel)
git config core.fileMode false >> "$LOG_FILE" 2>&1 || true

run_step "Menarik kode terbaru (git pull)" git -c core.fileMode=false pull --ff-only origin "$BRANCH"
run_step "Memasang dependensi (npm install)" npm install --include=dev --no-audit --no-fund --cache "$NPM_CONFIG_CACHE"
run_step "Generate Prisma Client" npx prisma generate
run_step "Menjalankan migrasi database" bash -c 'npx prisma migrate deploy || npx tsx scripts/apply-pending-migrations.ts'
run_step "Membangun aplikasi (next build)" npm run build

if command -v pm2 >/dev/null 2>&1; then
  # Report success before the reload: the reload restarts the process that serves the status API.
  write_status success "Memuat ulang aplikasi (pm2)" "Update selesai. Aplikasi sedang dimuat ulang."
  echo "" >> "$LOG_FILE"
  echo "==> [$(date '+%H:%M:%S')] Memuat ulang aplikasi (pm2 reload)" >> "$LOG_FILE"

  # Match existing PM2 process serving APP_DIR (handles custom names in aaPanel PM2 Manager)
  PM2_TARGET="$(node -e '
    const { execSync } = require("child_process");
    try {
      const list = JSON.parse(execSync("pm2 jlist", { encoding: "utf8" }));
      const cwd = process.cwd();
      const matched = list.filter(p => p && p.pm2_env && p.pm2_env.pm_cwd === cwd);
      if (matched.length > 0) {
        console.log(matched.map(p => p.name).join(" "));
      }
    } catch {}
  ' 2>/dev/null || true)"

  if [ -n "$PM2_TARGET" ]; then
    # shellcheck disable=SC2086
    pm2 reload $PM2_TARGET --update-env >> "$LOG_FILE" 2>&1 || pm2 restart $PM2_TARGET --update-env >> "$LOG_FILE" 2>&1 || {
      echo "!! pm2 reload gagal" >> "$LOG_FILE"
      write_status failed "Memuat ulang aplikasi (pm2)" "Build berhasil, tetapi pm2 reload gagal. Restart manual diperlukan."
      exit 1
    }
  else
    pm2 reload ecosystem.config.cjs --update-env >> "$LOG_FILE" 2>&1 || {
      echo "!! pm2 reload gagal" >> "$LOG_FILE"
      write_status failed "Memuat ulang aplikasi (pm2)" "Build berhasil, tetapi pm2 reload gagal. Restart manual diperlukan."
      exit 1
    }
  fi
  echo "Selesai." >> "$LOG_FILE"
else
  echo "PM2 tidak ditemukan — restart server secara manual untuk memakai versi baru." >> "$LOG_FILE"
  write_status success "Selesai (restart manual)" "Build berhasil. PM2 tidak ditemukan, restart server secara manual."
fi
