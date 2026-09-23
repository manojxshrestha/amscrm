# AMS Lynk

Internal CRM and business management platform for AMS Box Cyprus (packaging company).

## Stack

- Next.js 16 (App Router) + TypeScript
- Tailwind CSS 4 + shadcn-style UI primitives
- PostgreSQL 16 + Prisma
- Pino structured logging
- Vitest (unit/API tests)
- Docker Compose (Postgres + MinIO for local development)

## Requirements

- Node.js 22+
- npm 10+
- Docker + Docker Compose (for database and file storage)

## Getting started

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env.local

# 3. Start PostgreSQL + MinIO
docker compose up -d postgres minio

# 4. Apply database migrations + seed roles/users
npm run db:deploy
npm run db:seed

# 5. Run the dev server
npm run dev
```

Open http://localhost:3000 — redirected to `/login`. Health check at `/api/health`.

Default seeded admin (change via `.env.local` before seeding):

- Email: `admin@amsbox.local`
- Password: `ChangeMe123!`


## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Production build |
| `npm start` | Start production server |
| `npm run lint` | ESLint |
| `npm run format` | Prettier write |
| `npm run format:check` | Prettier check |
| `npm run typecheck` | TypeScript (`tsc --noEmit`) |
| `npm test` | Vitest run |
| `npm run test:watch` | Vitest watch |
| `npm run db:generate` | Generate Prisma client |
| `npm run db:migrate` | Create/apply dev migration |
| `npm run db:deploy` | Apply migrations (prod/staging) |
| `npm run db:studio` | Prisma Studio |
| `npm run db:seed` | Seed permissions, roles, admin user |

## Docker (full stack)

```bash
docker compose --profile full up --build
```

## Project structure

```
src/
  app/           # App Router pages, API routes, error boundaries
  components/    # UI primitives and layout components
  lib/           # env, logger, prisma, errors, api helpers, utils
prisma/          # schema + migrations
```

## Environment

See `.env.example`. Never commit real secrets. `.env.local` is gitignored.

## Phase status

- **Phase 1 (Foundation)** — complete
- **Phase 3 (Auth & RBAC)** — complete: NextAuth credentials, JWT sessions, permission catalog, route protection (`src/proxy.ts`), login UI, seed data
- **Phase 4 (Dashboard)** — complete: permission-aware nav/sidebar, dashboard service + `/api/dashboard/summary`, widget states (ok/empty/unavailable/forbidden), loading/error boundaries
- **Phase 5 (Leads / Enquiries)** — complete: Lead/LeadActivity/FollowUp schema + migration, leads service + CRUD/status/assign/activities APIs, follow-ups API, list/board/detail/new UI, configurable statuses, soft delete/archive, dashboard lead widgets; 83 tests pass
- **Phase 6 (Customers)** — complete: Customer/Contact/CustomerActivity schema + migration, customers service + CRUD/status/assign/activities APIs, contacts API, list/detail/new UI, timeline, linked leads, nav + dashboard module flags
- **Phase 7 (Products)** — complete: ProductCategory/Product/ProductSpecification/ProductFile schema + migration, products service + CRUD/status APIs, categories API, specs/files APIs, list/detail/new UI, admin-managed categories (not hard-coded), flexible JSONB + key/value specs, nav + dashboard module flags
- **Phase 8 (Quotations)** — complete: Quote/QuoteItem/QuoteRevision/QuoteActivity schema + migration, quotation service with server-side pricing, status workflow with transitions + revision snapshots, items/assign/activities/revisions/archive APIs, list/detail/new UI with quote builder, configurable statuses, soft archive, nav + dashboard `quotes_awaiting` widget
- **Phase 9 (Orders)** — complete: Order/OrderItem/OrderStatusHistory schema + migration, orders service with pricing + convert-quote-to-order, status workflow with transitions + immutable history, items/assign/archive/convert APIs, list/detail/new UI, configurable statuses, soft archive, nav + dashboard `orders_production` widget
- **Phase 10 (Staff)** — complete: Department/Staff/Attendance/LeaveType/LeaveRequest schema + migration, staff service with attendance correction audit + leave approval workflow, staff/departments/attendance/leave-types/leave APIs, staff/attendance/leave UI with loading/empty states, nav availability, dashboard `pending_leave` widget
- **Phase 11 (Tasks & Tickets)** — complete: Task/TaskComment/Ticket/TicketComment schema + migration, task/ticket services with status transition guards + comments, tasks/tickets CRUD/status/comments APIs, list/detail/new/edit UI with loading/empty states, nav availability, dashboard `open_tickets` + `pending_tasks` widgets
- **Phase 12 (Reports)** — complete: report catalog (15 reports across sales/operations/customers/staff) with per-report module permissions, date-range filters, `GET /api/reports` + `GET /api/reports/[key]` (JSON + CSV export via `reports.export`), `/reports` index + `/reports/[key]` viewer with table/empty/loading states, nav availability
- **Phase 13 (Website Integration)** — complete: `POST /api/integrations/enquiry` public webhook with HMAC-SHA256 signature + 5-min replay window (`x-enquiry-signature` / `x-enquiry-timestamp`), in-memory per-IP rate limit (10/min), zod payload validation (email-or-phone required, honeypot drop), `WebhookEvent` idempotency (unique key → replay returns original lead), 24h email duplicate detection, auto-created website lead with activity; `WEBSITE_WEBHOOK_SECRET` env + migration `20260922080000_integrations` (unapplied)
- **Phase 14 (Notifications)** — complete: `Notification` schema + migration `20260922090000_notifications` (unapplied), in-app notification service (`notify`/`notifyMany` best-effort, list/unread/mark-read/mark-all-read), `GET /api/notifications` + `PATCH /[id]` + `POST /read-all` (own rows only, no IDOR), `/notifications` screen with unread filter + pagination + mark-all, header bell with unread badge, nav entry; events wired: lead/task/ticket/order assignment, order status change, quote accepted/rejected, leave requested (managers) / approved / rejected. Email/Slack channels deferred (assumption: in-app only for now).
- **Phase 15 (Security & Audit)** — complete: immutable `AuditLog` schema + migration `20260922100000_audit_logs` (unapplied; no update/delete APIs), audit service (`recordAudit` best-effort append-only) + `GET /api/audit` (`audit.view`), `/audit` viewer with action/search filters + pagination + loading state, nav entry; events wired: login success/failure, lead status/assignment, quote status, order status, leave approve/reject, attendance correction, website webhook accepted/rejected; security headers hardened (CSP, HSTS, frame-ancestors none, etc.) in `next.config.ts`
- **Phase 16 (Testing)** — complete: unit tests for auth public-path middleware logic (`src/lib/auth/public-paths.ts`, extracted from `src/proxy.ts`), webhook service (honeypot drop, idempotent replay via P2002, email duplicate detection, no-email skip) with mocked Prisma, notification service ownership/IDOR + mark-all scoping with mocked Prisma, RBAC role-seed security tests (catalog-only grants, read-only/employee/admin privilege boundaries); plus existing coverage (schemas, transitions, pricing, signature, rate limits, RBAC checks, nav, reports, dashboard, api/errors/password/utils, badges, health)
- **Phase 17 (Production)** — complete: `docker-compose.prod.yml` (required secrets via env, no published DB/MinIO ports, healthcheck-gated app), `scripts/backup-db.sh` (gzip pg_dump + retention), `scripts/restore-db.sh` (confirmed destructive restore), `scripts/healthcheck.sh` (`/api/health` probe), production env section in `.env.example`, `DEPLOYMENT.md` (deploy/migrate/seed/backup/restore/monitoring/rollback runbook); structured logging already pino JSON in prod with redaction; migrations remain manual (Docker unavailable here — never applied)
- **Social inbox (Facebook / WhatsApp / Instagram)** — complete: `Conversation` + `SocialMessage` schema + migration `20260923120000_social_inbox`, Meta webhook `GET|POST /api/integrations/meta/webhook` (verify-token handshake + `X-Hub-Signature-256` + rate limit), parsers for Messenger/Instagram/WhatsApp Cloud API, phone match → lead/customer else auto-lead (`source: facebook|whatsapp|instagram`), `/inbox` + `/inbox/[id]`, `GET|PATCH /api/messages` (`messages.view` / `messages.manage`), `message.received` notifications, nav + audit `webhook.social_message` / `conversation.updated`. Env: `META_APP_SECRET`, `META_WEBHOOK_VERIFY_TOKEN`. Outbound replies from CRM deferred.
- All phases in `AGENTS.md` are now implemented

