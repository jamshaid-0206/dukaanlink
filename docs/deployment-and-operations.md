# DukaanLink — Setup, Deployment, Backup & Recovery Operations Guide

> **Pre-Launch Readiness Notice:** Do **not** deploy DukaanLink to process real B2B commerce until a **live, officially licensed payment gateway adapter** (e.g., PayFast Pakistan, JazzCash Corporate, EasyPaisa, or Safepay) is implemented, signed with official merchant credentials, and tested end-to-end in sandbox and staging. The built-in `sandbox_gateway` adapter is explicitly marked `NOT_LIVE` and is for development and automated testing only.

---

## 1. Environment & Secret Management

1. Copy the template environment files:
   - API: `apps/api/.env.example` → `apps/api/.env`
   - Web: `apps/web/.env.example` → `apps/web/.env`
2. **Never commit `.env` files or real credentials to Git.**
3. **Production Startup Guards (`apps/api/src/config/env.ts`):**
   - `NODE_ENV=production` refuses to boot unless:
     - `JWT_SECRET` is set and at least **32 characters** of cryptographically random entropy.
     - `PAYMENT_WEBHOOK_SECRET` is set and at least **24 characters**.
     - `MONGODB_URI` is explicitly set.
   - Generate strong secrets with:
     ```bash
     node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
     ```
4. **External Market Configuration:**
   - Copy `config/markets/default-market.example.json` to a target market file (e.g., `config/markets/active-market.json`), configure the target city/commercial zones, and point `MARKET_CONFIG_PATH` to it.

---

## 2. Local Development Setup

```bash
# Install all workspace dependencies
npm install

# Build shared package
npm run build:shared

# Start API (port 5000) and Web (port 5173)
npm run dev:api
npm run dev:web
```

### Bootstrapping the First Super Admin (Zero Hardcoded Credentials)
Super Admin registration is permanently disabled on public API routes. Provision the initial Super Admin via the CLI bootstrap script using ephemeral environment variables:

```bash
SUPER_ADMIN_EMAIL="admin@yourdomain.com" \
SUPER_ADMIN_PASSWORD="YourStrongPassword!2026" \
SUPER_ADMIN_NAME="Platform Administrator" \
npm -w @dukaanlink/api run bootstrap:admin
```

---

## 3. Production Deployment (Docker Compose + Reverse Proxy TLS)

1. Terminate HTTPS/TLS at your edge reverse proxy (Nginx, Caddy, Cloudflare, or cloud load balancer) forwarding to `web:80`.
2. Ensure `CLIENT_ORIGIN` matches the exact HTTPS origin(s) (comma-separated if multiple) so CORS and the cookie CSRF Origin guard permit browser requests.
3. Start the stack:
   ```bash
   docker compose up -d --build
   ```
4. Initialize the MongoDB replica set (required for multi-document ACID transactions in production):
   ```bash
   docker compose exec mongodb mongosh --eval "rs.initiate()"
   ```
5. Verify health:
   ```bash
   curl -fsS https://yourdomain.com/api/health
   ```

---

## 4. Backup & Disaster Recovery Procedures

### 4.1 Automated Daily Backups (`mongodump`)
Schedule a daily encrypted backup job (or use MongoDB Atlas continuous cloud backup with Point-in-Time Recovery):

```bash
#!/usr/bin/env bash
set -euo pipefail
TIMESTAMP=$(date -u +"%Y%m%dT%H%M%SZ")
BACKUP_DIR="/var/backups/dukaanlink/${TIMESTAMP}"
mkdir -p "${BACKUP_DIR}"

mongodump \
  --uri="${MONGODB_URI}" \
  --oplog \
  --gzip \
  --archive="${BACKUP_DIR}/dukaanlink.archive.gz"

# Encrypt backup at rest before uploading to off-site object storage (S3 / Backblaze / GCS)
# gpg --batch --yes --symmetric --cipher-algo AES256 "${BACKUP_DIR}/dukaanlink.archive.gz"
```

- **Retention policy:** Keep 14 daily, 8 weekly, and 12 monthly encrypted snapshots in a separate cloud region/account.
- **Immutability:** Never allow destructive deletes on `AuditLog`, `PaymentEvent`, or `Order` collections.

### 4.2 Point-in-Time / Snapshot Restore (`mongorestore`)
1. Place the API in maintenance mode (stop incoming checkout/payment traffic).
2. Restore into a clean staging database first to verify integrity:
   ```bash
   mongorestore \
     --uri="${RESTORE_MONGODB_URI}" \
     --gzip \
     --oplogReplay \
     --archive="/var/backups/dukaanlink/<TIMESTAMP>/dukaanlink.archive.gz"
   ```
3. Verify document counts for `users`, `orders`, `paymenttransactions`, `paymentevents`, `wholesaleoffers`, and `auditlogs`.
4. After cutover, run payment reconciliation (`POST /api/v1/payments/reconcile` as Super Admin) to sync any in-flight gateway payments that occurred near the failure window.

### 4.3 Quarterly Restore Drill
Test restoring the latest encrypted backup to an isolated environment at least once per quarter and record Recovery Time Objective (RTO) and Recovery Point Objective (RPO).

---

## 5. Logging, Monitoring & Incident Runbook

- **Request Correlation:** Every HTTP response includes an `X-Request-Id` header, which is also logged on unhandled server errors (`event: "unhandled_server_error"`).
- **Reservation Cleanup Job:** Runs automatically every 60 seconds (`startReservationCleanupJob`) to release expired unpaid stock reservations.
- **Delayed/Missing Webhooks:** Super Admins can trigger `POST /api/v1/payments/reconcile` (or click **Reconcile Pending** in `/admin/payments`) to query the payment gateway authoritatively and confirm or release stuck sessions.
