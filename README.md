# AMS Lynk

Internal CRM and business management platform for a packaging company.

It centralises leads, customers, products, quotations, orders, staff, attendance, leave, tasks, tickets, reports, notifications, documents, audit logs, and a social messaging inbox (Facebook / WhatsApp / Instagram) in one permission-aware web app.

---

## Features

| Module | What you can do |
|--------|-----------------|
| **Dashboard** | Permission-aware widgets: pipeline, follow-ups, quotes, orders, staff, tickets |
| **Leads / Enquiries** | Create, assign, track status, log activities, schedule follow-ups, board view |
| **Customers** | Companies & contacts, timeline, linked leads/quotes/orders, status & assignment |
| **Products** | Catalogue with categories, custom/off-the-shelf specs, files, status |
| **Quotations** | Quote builder, pricing, revisions, status workflow, convert to order |
| **Orders** | Lifecycle (new → production → ready → delivered), items, history, convert from quote |
| **Staff** | Directory, departments, employment profile |
| **Attendance** | Self check-in/out, admin corrections with audit trail, late/early metrics |
| **Leave** | Request, approve/reject, self-cancel, history |
| **Tasks & Tickets** | Assign, priority, status transitions, comments |
| **Reports** | 15 reports (sales, operations, customers, staff) with CSV export |
| **Notifications** | In-app bell with unread count for assignments and status changes |
| **Documents** | Upload/manage files linked to business records |
| **Social inbox** | Inbound Facebook / Instagram / WhatsApp messages → conversations → leads |
| **Audit logs** | Immutable trail of logins, status changes, approvals, admin actions |
| **Admin** | Users, roles, permission-based RBAC |

---

## Tech stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4
- **Backend:** Next.js Route Handlers, Zod validation, service layer
- **Database:** PostgreSQL 16 + Prisma ORM
- **Auth:** NextAuth (credentials) with JWT sessions
- **AuthZ:** Permission-based RBAC (not role-name hardcoding)
- **Logging:** Pino (structured JSON in production)
- **Tests:** Vitest (unit/API), Playwright (E2E)
- **Local infra:** Docker Compose (Postgres + MinIO) — or native Postgres

---

## Prerequisites

- **Node.js 22+** and **npm 10+**
- **PostgreSQL 16+** (Docker Compose or a local/native install)
- Optional: **Docker + Docker Compose** for full local stack
- Optional: **MinIO** (S3-compatible) if you use object storage instead of local disk

---

## Installation

### 1. Clone and install

```bash
git clone https://github.com/manojxshrestha/amscrm.git
cd amscrm
npm install
```

### 2. Configure environment

```bash
cp .env.example .env.local
```

Edit `.env.local` at minimum:

| Variable | Required | Notes |
|----------|----------|--------|
| `DATABASE_URL` | Yes | e.g. `postgresql://amsbox:amsbox@localhost:5432/amsbox_crm` |
| `AUTH_SECRET` | Yes | `openssl rand -base64 32` |
| `NEXT_PUBLIC_APP_URL` | Yes | `http://localhost:3000` in development |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | Yes | First admin created on seed |
| `WEBSITE_WEBHOOK_SECRET` | For site integration | `openssl rand -hex 32` (min 32 chars) |
| `META_APP_SECRET` | For social inbox | Meta app secret (signature verification) |
| `META_WEBHOOK_VERIFY_TOKEN` | For social inbox | Random string ≥ 8 chars (webhook handshake) |
| `CRON_SECRET` | Optional | Bearer token for `/api/jobs/reminders` (min 16 chars) |
| `FILE_STORAGE_DRIVER` | Yes | `local` (default) or S3-compatible settings |

**Never commit `.env.local`.** It is gitignored. Never put real secrets in `.env.example`.

### 3. Start PostgreSQL

**Option A — Docker Compose (recommended for local dev):**

```bash
docker compose up -d postgres minio
```

**Option B — Native PostgreSQL:**

Create a database and user matching `DATABASE_URL`, for example:

```sql
CREATE USER amsbox WITH PASSWORD 'amsbox' CREATEDB;
CREATE DATABASE amsbox_crm OWNER amsbox;
```

### 4. Migrate and seed

```bash
npm run db:deploy    # apply all migrations
npm run db:seed      # permissions, roles, admin user
```

For local schema changes during development:

```bash
npm run db:migrate   # create + apply a dev migration
npm run db:generate  # regenerate Prisma client after schema edits
```

### 5. Run the app

```bash
npm run dev
```

Open **http://localhost:3000** — you will be redirected to `/login`.

Health check: **http://localhost:3000/api/health**

---

## First login

Default seeded admin (change password in `.env.local` **before** first seed, or update the user later):

- **Email:** `admin@amsbox.local`
- **Password:** `ChangeMe123!`

After login you land on the **Dashboard**. Use the sidebar to move between modules.

### Keyboard shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl` / `Cmd` + `K` | Open full-screen search |
| `f` | Browser full screen (YouTube-style; ignored while typing) |
| `Esc` | Close search / exit full screen |
| `Ctrl` / `Cmd` + `/` | Toggle dark / light theme |

### Sidebar

- **Hide sidebar:** panel icon next to **AMS Lynk** (persists across reloads)
- **Show sidebar:** panel icon in the header when hidden
- Sections: main links, **Operations**, **Administration**, **System**

---

## Using the app

### Leads pipeline

1. **Leads → New lead** (or receive a website/social enquiry)
2. Qualify, assign, add activities and **follow-ups**
3. Move status: New → Contacted → Qualified → … → Won / Lost
4. Convert to customer when won

### Quotations → Orders

1. **Quotations → New quotation** — add line items, pricing, taxes, expiry
2. Send → negotiate → **Accept**
3. **Convert to order** — order inherits items and pricing
4. Track order status through production and delivery

### Staff & attendance

- Employees: **Attendance → Check in / Check out**
- Managers/admins: correct records (audited), approve leave
- **Leave → New request** → manager approves/rejects → employee notified

### Social inbox (Facebook / WhatsApp / Instagram)

1. Set `META_APP_SECRET` and `META_WEBHOOK_VERIFY_TOKEN` in `.env.local`
2. Point Meta’s webhook at:
   - `GET  https://<your-host>/api/integrations/meta/webhook` (verification handshake)
   - `POST https://<your-host>/api/integrations/meta/webhook` (messages)
3. Local development needs a public URL (e.g. ngrok / Cloudflare Tunnel)
4. Inbound messages appear under **Inbox**; unmatched phones auto-create a lead

Permissions: `messages.view` / `messages.manage` (granted to admin, sales, read-only roles by default).

### Website enquiry webhook

Public form data can create leads via:

```http
POST /api/integrations/enquiry
```

Protected by HMAC-SHA256 (`x-enquiry-signature` + `x-enquiry-timestamp`), rate limiting, idempotency, and duplicate detection. Secret: `WEBSITE_WEBHOOK_SECRET`.

---

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm start` | Serve production build |
| `npm run lint` / `npm run lint:fix` | ESLint |
| `npm run format` / `npm run format:check` | Prettier |
| `npm run typecheck` | TypeScript check (`tsc --noEmit`) |
| `npm test` | Run Vitest suite |
| `npm run test:watch` | Vitest watch mode |
| `npm run test:e2e` | Playwright E2E |
| `npm run db:generate` | Generate Prisma client |
| `npm run db:migrate` | Dev migration (create + apply) |
| `npm run db:deploy` | Apply migrations (staging/production) |
| `npm run db:push` | Push schema without migration (use with care) |
| `npm run db:studio` | Prisma Studio (DB GUI) |
| `npm run db:seed` | Seed permissions, roles, admin |

---

## Testing

```bash
npm run typecheck
npm run lint
npm test
```

Coverage includes auth/RBAC, leads/customers/quotes/orders scoping (IDOR), pricing, webhooks, attendance/leave, notifications, audit, social message parsing, and UI component tests.

---

## Project structure

```
src/
  app/                 # App Router pages + API route handlers
    (app)/             # Authenticated app shell (dashboard, CRM, admin…)
    (auth)/            # Login
    api/               # REST-style JSON APIs
  components/          # UI components (layout, domain, ui primitives)
  hooks/               # Client hooks (search, fullscreen, sidebar, tables)
  lib/                 # env, prisma, rbac, services, schemas, utils
  proxy.ts             # Middleware: auth + public paths + security headers
prisma/
  schema.prisma        # Data model
  migrations/          # SQL migrations
  seed.ts              # Roles, permissions, admin user
scripts/               # backup-db.sh, restore-db.sh, healthcheck.sh
docker-compose.yml     # Local Postgres + MinIO
docker-compose.prod.yml# Production overlay
DEPLOYMENT.md          # Production deploy / backup / restore runbook
AGENTS.md              # Product & architecture specification
```

---

## Production

See **[DEPLOYMENT.md](./DEPLOYMENT.md)** for the full runbook (deploy, migrate, seed, backup, restore, health checks, rollback).

Overview:

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile full up -d --build
```

Required production secrets (compose refuses to start without them): strong `POSTGRES_PASSWORD`, `AUTH_SECRET`, `WEBSITE_WEBHOOK_SECRET`, public `NEXT_PUBLIC_APP_URL`, MinIO credentials. Database and MinIO ports are **not** published in production.

Backup / restore helpers:

```bash
./scripts/backup-db.sh
./scripts/restore-db.sh   # destructive — confirmation required
./scripts/healthcheck.sh
```

---

## Security notes

- Permission check on every protected API route (frontend checks are not enough)
- Soft delete / archive for business history (no casual hard deletes)
- Audit log is append-only (no update/delete APIs)
- Webhook signatures + rate limiting on public endpoints
- Security headers (CSP, HSTS, frame-ancestors, etc.) in `next.config.ts`
- Secrets only via environment variables — never in the repo
