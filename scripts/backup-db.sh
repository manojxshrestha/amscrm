#!/usr/bin/env bash
# Backup PostgreSQL to ./backups (or $BACKUP_DIR). Retention: $BACKUP_RETENTION_DAYS (default 14).
# Usage: ./scripts/backup-db.sh
# Requires: pg_dump, DATABASE_URL in environment (or docker compose context).
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"
STAMP="$(date +%Y%m%d_%H%M%S)"
FILE="${BACKUP_DIR}/amsbox_${STAMP}.sql.gz"

mkdir -p "${BACKUP_DIR}"

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "ERROR: DATABASE_URL is not set" >&2
  exit 1
fi

echo "Backing up to ${FILE} ..."
pg_dump --no-owner --no-privileges "${DATABASE_URL}" | gzip -9 > "${FILE}"
echo "Done: ${FILE} ($(du -h "${FILE}" | cut -f1))"

# Prune old backups
find "${BACKUP_DIR}" -name 'amsbox_*.sql.gz' -mtime "+${RETENTION_DAYS}" -print -delete
