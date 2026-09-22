#!/usr/bin/env bash
# Probe /api/health. Exit 0 if healthy, 1 otherwise.
# Usage: ./scripts/healthcheck.sh [base_url]
set -euo pipefail

BASE_URL="${1:-${APP_BASE_URL:-http://localhost:3000}}"
RESP="$(curl -fsS --max-time 10 "${BASE_URL}/api/health")" || {
  echo "UNHEALTHY: no response from ${BASE_URL}/api/health" >&2
  exit 1
}
echo "${RESP}"
echo "${RESP}" | grep -q '"status":"ok"'
