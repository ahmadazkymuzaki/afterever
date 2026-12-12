#!/usr/bin/env bash
set -euo pipefail

# EverAfter SQLite WAL + Persistent Storage Backup Script
# Usage: sudo /usr/local/bin/backup-sqlite.sh

DB_PATH="${EVERAFTER_DB_PATH:-/var/lib/everafter/data/everafter.db}"
STORAGE_PATH="${EVERAFTER_STORAGE_PATH:-/var/lib/everafter/storage}"
BACKUP_ROOT="${EVERAFTER_BACKUP_DIR:-/var/backups/everafter}"
RETENTION_DAYS="${EVERAFTER_RETENTION_DAYS:-14}"
BACKUP_REQUIRE_ENCRYPTION="${BACKUP_REQUIRE_ENCRYPTION:-false}"
BACKUP_ENCRYPTION_KEY_FILE="${BACKUP_ENCRYPTION_KEY_FILE:-}"

if [[ -z "${BACKUP_ENCRYPTION_KEY:-}" && -n "$BACKUP_ENCRYPTION_KEY_FILE" && -f "$BACKUP_ENCRYPTION_KEY_FILE" ]]; then
  export BACKUP_ENCRYPTION_KEY
  BACKUP_ENCRYPTION_KEY="$(tr -d '\r\n' < "$BACKUP_ENCRYPTION_KEY_FILE")"
fi

if [[ "$BACKUP_REQUIRE_ENCRYPTION" == "true" && -z "${BACKUP_ENCRYPTION_KEY:-}" ]]; then
  echo "[ERROR] BACKUP_REQUIRE_ENCRYPTION=true requires BACKUP_ENCRYPTION_KEY or BACKUP_ENCRYPTION_KEY_FILE." >&2
  exit 1
fi

TS="$(date +"%Y%m%d-%H%M%S")"
TARGET_DIR="$BACKUP_ROOT/$TS"

mkdir -p "$TARGET_DIR"
umask 077

if [[ ! -f "$DB_PATH" ]]; then
  echo "[ERROR] SQLite database not found at: $DB_PATH" >&2
  exit 1
fi

echo "[1/5] Creating consistent online SQLite backup via .backup..."
sqlite3 "$DB_PATH" ".timeout 10000" ".backup '$TARGET_DIR/everafter.db'"

echo "[2/5] Verifying SQLite backup integrity..."
INTEGRITY="$(sqlite3 "$TARGET_DIR/everafter.db" "PRAGMA integrity_check;")"
if [[ "$INTEGRITY" != "ok" ]]; then
  echo "[ERROR] Backup integrity check failed: $INTEGRITY" >&2
  exit 1
fi

echo "[3/5] Archiving uploaded files..."
if [[ -d "$STORAGE_PATH" ]]; then
  tar -czf "$TARGET_DIR/storage.tar.gz" -C "$(dirname "$STORAGE_PATH")" "$(basename "$STORAGE_PATH")"
fi

gzip -f "$TARGET_DIR/everafter.db"

encrypt_and_hash() {
  local src="$1"
  if [[ -n "${BACKUP_ENCRYPTION_KEY:-}" ]]; then
    export BACKUP_ENCRYPTION_KEY
    openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt \
      -in "$src" -out "${src}.enc" -pass env:BACKUP_ENCRYPTION_KEY
    rm -f "$src"
    chmod 600 "${src}.enc"
    if command -v sha256sum >/dev/null 2>&1; then
      sha256sum "${src}.enc" > "${src}.enc.sha256"
      chmod 600 "${src}.enc.sha256"
    fi
  else
    chmod 600 "$src"
    if command -v sha256sum >/dev/null 2>&1; then
      sha256sum "$src" > "${src}.sha256"
      chmod 600 "${src}.sha256"
    fi
  fi
}

echo "[4/5] Applying encryption and SHA-256 checksums..."
encrypt_and_hash "$TARGET_DIR/everafter.db.gz"
if [[ -f "$TARGET_DIR/storage.tar.gz" ]]; then
  encrypt_and_hash "$TARGET_DIR/storage.tar.gz"
fi

echo "[5/5] Pruning backups older than $RETENTION_DAYS days..."
find "$BACKUP_ROOT" -mindepth 1 -maxdepth 1 -type d -mtime +"$RETENTION_DAYS" -exec rm -rf {} +
find "$BACKUP_ROOT" -maxdepth 2 -type f \( -name "*.gz" -o -name "*.enc" -o -name "*.sha256" \) -mtime +"$RETENTION_DAYS" -delete

echo "Backup completed successfully: $TARGET_DIR"
