# Deployment — AMS Box Cyprus CRM

Phase 17 (production) runbook. Development setup lives in `README.md`.

## Stack

- Next.js standalone app in Docker (`Dockerfile`, multi-stage, non-root user)
- PostgreSQL 16 (`docker-compose.yml`)
- MinIO for file storage (optional; profile `full`)
- Compose overlays: `docker-compose.yml` (base/dev) + `docker-compose.prod.yml` (production hardening)

## Environment

1. Copy `.env.example` → `.env` and fill every value marked **required** in the Production section.
2. Secrets are never committed. Generate with:
   - `AUTH_SECRET`: `openssl rand -base64 32`
   - `WEBSITE_WEBHOOK_SECRET`: `openssl rand -hex 32` (must match the AMS Box website)
   - `POSTGRES_PASSWORD` / `MINIO_ROOT_PASSWORD`: unique random values
3. `NEXT_PUBLIC_APP_URL` must be the public **https** URL (e.g. `https://crm.amsbox.com.cy`).

## First deploy

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile full build
docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile full run --rm app npx prisma migrate deploy
docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile full run --rm app npx prisma db seed
docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile full up -d
```

- Migrations are **manual SQL** in this repo (`prisma/migrations/`); never auto-applied on build.
- Seed creates the initial super admin from `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`. Change the password after first login.

## Routine deploy (new build)

```bash
git pull   # when a remote exists
docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile full build
docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile full run --rm app npx prisma migrate deploy
docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile full up -d --no-deps app
```

## Health / monitoring

- App exposes `GET /api/health` → `{"status":"ok"|"degraded"}` (503 when DB unreachable).
- Probe: `./scripts/healthcheck.sh https://crm.amsbox.com.cy`
- Wire the same URL into an external uptime monitor (Uptime Kuma, UptimeRobot, cloud load-balancer health check).
- Logs: pino JSON in production (redacted paths: password, secret, token, cookie). Ship container logs with your log driver (`docker logs`, Loki, CloudWatch, etc.). Level via `LOG_LEVEL`.
- There is no in-app metrics server; use Docker stats / host metrics for CPU/memory.

## Backups

```bash
export DATABASE_URL=postgresql://user:pass@host:5432/amsbox_crm
./scripts/backup-db.sh                      # → ./backups/amsbox_*.sql.gz
BACKUP_RETENTION_DAYS=14 ./scripts/backup-db.sh
```

- Schedule via cron: `0 2 * * * cd /path/to/app && DATABASE_URL=... ./scripts/backup-db.sh`
- Copy `backups/` off-host (object storage / another machine).
- Restore (destructive): `./scripts/restore-db.sh backups/amsbox_YYYYMMDD_HHMMSS.sql.gz` then re-run `prisma migrate deploy` if schema changed.

## Reverse proxy / TLS

- Terminate TLS at nginx/Caddy/cloud LB; forward to app port 3000.
- App already sets security headers incl. HSTS/CSP in `next.config.ts`.
- Do not publish Postgres/MinIO ports in production (the prod overlay clears published ports).

## Rollback

1. Restore the previous DB backup if a migration was applied.
2. Deploy the previous image/build.
3. Check `/api/health` and login.

## Environment matrix

| Stage    | Compose                                | NODE_ENV   | DB ports published |
|----------|----------------------------------------|------------|--------------------|
| Dev      | `docker compose --profile full up`     | development| yes (5432)         |
| Production| `-f docker-compose.yml -f docker-compose.prod.yml --profile full` | production | no |
