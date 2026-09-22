#!/usr/bin/env bash
# Restore a backup into the database. Destructive — overwrites current data.
# Usage: ./scripts/restore-db.sh backups/amsbox_YYYYMMDD_HHMMSS.sql.gz
set -euo pipefail

FILE="${1:?Usage: restore-db.sh <backup.sql.gz>}"

if [[ ! -f "${FILE}" ]]; then
  echo "ERROR: file not found: ${FILE}" >&2
  exit 1
fi

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "ERROR: DATABASE_URL is not set" >&2
  exit 1
fi

echo "WARNING: this will overwrite the database at ${DATABASE_URL%%@*}@***"
read -r -p "Type RESTORE to confirm: " CONFIRM
if [[ "${CONFIRM}" != "RESTORE" ]]; then
  echo "Aborted." >&2
  exit 1
fi

echo "Restoring ${FILE} ..."
gunzip -c "${FILE}" | psql -v ON_ERROR_STOP=1 "${DATABASE_URL}"
echo "Restore complete."
