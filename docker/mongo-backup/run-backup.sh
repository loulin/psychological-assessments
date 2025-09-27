#!/usr/bin/env bash
set -euo pipefail

INTERVAL_SECONDS=${BACKUP_INTERVAL_SECONDS:-86400}
RETENTION_DAYS=${BACKUP_RETENTION_DAYS:-7}
TARGET_DIR=${BACKUP_TARGET_DIR:-/backups}
MONGO_URI=${MONGO_BACKUP_URI:-mongodb://mongo:27017/assessments?replicaSet=rs0}

mkdir -p "$TARGET_DIR"

cleanup_old_backups() {
  find "$TARGET_DIR" -type f -mtime +"$RETENTION_DAYS" -name 'mongodump-*.archive.gz' -delete || true
}

create_backup() {
  local timestamp
  timestamp=$(date +%Y-%m-%dT%H-%M-%S)
  local archive_path="${TARGET_DIR}/mongodump-${timestamp}.archive.gz"
  mongodump --uri "$MONGO_URI" --gzip --archive="$archive_path"
  echo "[mongo-backup] Backup written to $archive_path"
}

while true; do
  create_backup
  cleanup_old_backups
  sleep "$INTERVAL_SECONDS"
done
