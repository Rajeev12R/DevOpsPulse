# DevOpsPulse — Service Health Monitoring & Incident Management Platform

DevOpsPulse is a production-quality MERN stack platform for registering HTTP/HTTPS services, continuously monitoring their availability and latency from an independent background worker, detecting outages via configurable failure/recovery thresholds, managing incident lifecycles, and computing real-time reliability metrics.

---

## 1. Project Overview

Modern engineering teams need immediate visibility into service availability, latency regressions, and incident resolution performance without relying on opaque third-party SaaS tools. DevOpsPulse provides a self-hosted, multi-tenant monitoring and incident management system with strict SSRF protections, atomic concurrency locking, MongoDB aggregation analytics, and a dark-first operational dashboard.

## 2. Problem Statement

Ad-hoc health checks and naive uptime scripts suffer from:
- False positives from transient network blips (lack of consecutive failure/recovery thresholds).
- Duplicate incident alerts during sustained outages.
- Overlapping check execution when slow endpoints exceed polling intervals.
- SSRF vulnerabilities when fetching user-supplied URLs.
- Inaccurate availability metrics that count missing checks as uptime.

DevOpsPulse solves each of these with deterministic state transitions, database-enforced invariants, and verifiable metric calculations.

## 3. Features

- **JWT Authentication & Isolation:** Bcrypt password hashing, protected frontend/backend routes, and strict per-user ownership on services, check results, incidents, and notifications.
- **SSRF-Hardened Service Management:** Validates URL syntax and schemes (`http:`/`https:`), blocks localhost, RFC1918 private networks, CGNAT, link-local/cloud metadata (`169.254.169.254`), DNS rebinding to private IPs, and HTTP redirects (`maxRedirects: 0`).
- **Independent Background Worker:** Runs separately from the Express API using `node-cron`, atomic `findOneAndUpdate` service locks with lease expiration, bounded concurrency, and high-resolution timing (`process.hrtime.bigint()`).
- **Configurable Health Criteria:** Expected HTTP status code, optional response body substring assertion, timeout enforcement, degraded latency threshold, failure threshold, and recovery threshold.
- **Automated Incident Lifecycle:** `OPEN -> ACKNOWLEDGED -> RESOLVED` with a partial unique MongoDB index preventing duplicate active incidents per service, automatic recovery resolution, and full activity timeline.
- **In-App Notifications:** Alerts for incident creation, acknowledgement, resolution, service degradation, and service recovery with unread filtering and read-all actions.
- **MongoDB Aggregation Analytics:** Real-time calculation of check-based uptime %, avg/min/max/P95 latency, MTTR, MTTA, downtime, and time-series charts over `24h`, `7d`, and `30d` windows.

## 4. Technology Stack

- **Frontend:** React 19, Vite 8, Tailwind CSS v4, React Router, Axios, Recharts, Lucide React
- **Backend:** Node.js, Express 5, Mongoose 9, JWT (`jsonwebtoken`), `bcrypt`, `node-cron`, `helmet`, `cors`, `express-rate-limit`
- **Database:** MongoDB
- **Testing:** Vitest, Supertest, `mongodb-memory-server`

## 5. Architecture Diagram

```text
+-------------------+         HTTP / JSON (JWT)        +------------------------+
|   React + Vite    | <------------------------------> |   Express API Server   |
|  (Tailwind,       |                                  |  (Auth, CRUD, Metrics, |
|   Recharts)       |                                  |   Incidents, Alerts)   |
+-------------------+                                  +-----------+------------+
                                                                   |
                                                                   v
+-------------------+     Atomic Lock + CheckResult    +------------------------+
| Monitoring Worker | <------------------------------> |        MongoDB         |
| (node-cron,       |                                  | (Users, Services,      |
|  bounded pool)    |                                  |  CheckResults,         |
+---------+---------+                                  |  Incidents,            |
          |                                            |  Notifications,        |
          | HTTP/HTTPS (SSRF-guarded, no redirects)    |  WorkerHeartbeats)     |
          v                                            +------------------------+
+-------------------+
|  Target Services  |
+-------------------+
```

## 6. Folder Structure

```text
DevOpsPulse/
├── client/
│   ├── src/
│   │   ├── components/       # ConfirmDialog, ProtectedRoute, StateViews, StatusBadge
│   │   ├── context/          # AuthContext, ToastContext
│   │   ├── layouts/          # DashboardLayout (responsive sidebar + mobile nav)
│   │   ├── pages/            # 10 pages: Login, Register, Dashboard, Services, Form, Details, Incidents, IncidentDetails, Notifications, Settings
│   │   ├── services/         # Axios API client & endpoint wrappers
│   │   ├── utils/            # Duration, latency, uptime, and timestamp formatters
│   │   ├── App.jsx
│   │   └── index.css
│   ├── .env.example
│   └── package.json
├── server/
│   ├── src/
│   │   ├── config/           # env.js, db.js
│   │   ├── controllers/      # auth, service, incident, notification, analytics
│   │   ├── middleware/       # auth.js, errorHandler.js, rateLimiter.js
│   │   ├── models/           # User, Service, CheckResult, Incident, Notification, WorkerHeartbeat
│   │   ├── routes/           # Express route definitions + deterministic test targets
│   │   ├── services/         # healthCheckExecutor, monitoringEngine, incidentService, metricsService
│   │   ├── utils/            # errors.js, ssrfGuard.js, seed.js
│   │   ├── validators/       # authValidator.js, serviceValidator.js
│   │   ├── workers/          # monitorWorker.js (standalone worker entrypoint)
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/
│   │   ├── setup.js
│   │   └── apiAndMonitoring.test.js
│   ├── .env.example
│   ├── vitest.config.js
│   └── package.json
├── .env.example
├── .gitignore
└── README.md
```

## 7. MongoDB Schema Overview

- **User:** `name`, `email` (unique), `passwordHash` (`select: false`), `role`, UTC timestamps.
- **Service:** `owner` (ref `User`), `name`, `description`, `url`, `method`, `expectedStatus`, `expectedBodySubstring`, `degradedLatencyMs`, `intervalSeconds`, `timeoutMs`, `failureThreshold`, `recoveryThreshold`, `isEnabled`, `status` (`UP|DEGRADED|DOWN|PAUSED`), `consecutiveFailures`, `consecutiveSuccesses`, `nextCheckAt`, `isChecking`, `lockExpiresAt`. Indexes on `{ owner, createdAt }` and `{ isEnabled, nextCheckAt, isChecking }`.
- **CheckResult:** `service` (ref `Service`), `owner` (ref `User`), `checkedAt` (UTC), `outcome` (`success|failure|timeout`), `statusCode`, `responseTimeMs`, `errorMessage`, `failureReason`, `serviceStatusAfter`, `isHealthy`. Includes a TTL index on `checkedAt` (`CHECK_RETENTION_DAYS`, default 30 days) to bound telemetry growth without deleting `Incident` records.
- **Incident:** `incidentNumber` (unique), `service` (ref `Service`), `owner` (ref `User`), `title`, `description`, `severity`, `status` (`OPEN|ACKNOWLEDGED|RESOLVED`), `detectedAt`, `acknowledgedAt`, `resolvedAt`, `rootCause`, `resolutionNote`, `resolvedBy`, `activityHistory`. Enforces a **partial unique index** on `{ service: 1 }` where `status IN ['OPEN', 'ACKNOWLEDGED']` to guarantee at most one active incident per service.
- **Notification:** `owner`, `type`, `title`, `message`, `service`, `incident`, `isRead`, `readAt`.
- **WorkerHeartbeat:** Tracks `workerId`, `status`, `startedAt`, `lastBeatAt`, `lastRunDurationMs`, `checksExecutedTotal`.

## 8. API Endpoint Documentation

All protected endpoints require `Authorization: Bearer <token>`.

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | API liveness check |
| `POST` | `/api/auth/register` | Register a new user |
| `POST` | `/api/auth/login` | Authenticate and receive JWT |
| `GET` | `/api/auth/me` | Get authenticated user profile |
| `PATCH` | `/api/auth/me` | Update user display name |
| `GET` | `/api/services` | List user's services (`status`, `search`) |
| `POST` | `/api/services` | Register a new service (SSRF validated) |
| `GET` | `/api/services/:id` | Get service details + active incident |
| `PUT/PATCH` | `/api/services/:id` | Update service configuration |
| `PATCH` | `/api/services/:id/toggle` | Pause or resume monitoring |
| `DELETE` | `/api/services/:id` | Delete service and associated records |
| `GET` | `/api/services/:id/checks` | Paginated check history (`page`, `limit`, `outcome`) |
| `GET` | `/api/incidents` | List incidents (`status`, `severity`, `page`, `limit`) |
| `GET` | `/api/incidents/:id` | Get incident details and activity timeline |
| `PATCH` | `/api/incidents/:id/acknowledge` | Acknowledge an `OPEN` incident |
| `PATCH` | `/api/incidents/:id/resolve` | Manually resolve an `OPEN`/`ACKNOWLEDGED` incident |
| `GET` | `/api/notifications` | List notifications (`unreadOnly`, `page`, `limit`) |
| `PATCH` | `/api/notifications/:id/read` | Mark single notification as read |
| `PATCH` | `/api/notifications/read-all` | Mark all notifications as read |
| `GET` | `/api/analytics/dashboard?period=24h\|7d\|30d` | Dashboard metrics, heartbeat, and time-series |
| `GET` | `/api/analytics/services/:id?period=24h\|7d\|30d` | Per-service metrics and time-series |

## 9. Monitoring Engine Explanation

1. **Tick Scheduling:** `monitorWorker.js` schedules `runMonitoringCycle` via `node-cron` (every `WORKER_TICK_INTERVAL_SECONDS`, default 5s) with an `isCycleRunning` re-entrancy guard.
2. **Atomic Claiming:** `acquireDueServices` claims enabled services where `nextCheckAt <= now` and `(isChecking == false || lockExpiresAt <= now)` using `findOneAndUpdate`, preventing overlapping checks.
3. **Execution:** `executeHttpHealthCheck` re-validates SSRF rules, disables redirects (`maxRedirects: 0`), enforces `timeoutMs` via `AbortController`, and times the request with `process.hrtime.bigint()`.
4. **State Transitions:**
   - **UP:** Check passes status, optional body substring, and latency `< degradedLatencyMs`.
   - **DEGRADED:** Either check passes but latency `>= degradedLatencyMs`, or transient failure occurs below `failureThreshold`.
   - **DOWN:** Consecutive failures reach `failureThreshold`; creates an incident if none is active.
   - **PAUSED:** Monitoring disabled by user.
5. **Heartbeat:** Every cycle updates `WorkerHeartbeat` so the dashboard displays live worker health.

## 10. Metric Calculation Formulas

- **Check-Based Uptime (%):** `((successfulChecks / totalChecks) * 100)` over `[periodStart, now]`. Returns `null` ("No data") when `totalChecks === 0` — missing checks are never counted as successful.
- **Average / Min / Max Response Time:** Computed via MongoDB `$group` aggregation over `CheckResult.responseTimeMs`.
- **P95 Response Time:** Computed from sorted `responseTimeMs` values using nearest-rank index `ceil(0.95 * N) - 1`.
- **Total Downtime:** Sum of incident overlap durations `min(resolvedAt ?? now, periodEnd) - max(detectedAt, periodStart)` for incidents overlapping the selected period.
- **MTTR (Mean Time To Resolve):** Average of `(resolvedAt - detectedAt)` for resolved incidents detected in the period.
- **MTTA (Mean Time To Acknowledge):** Average of `(acknowledgedAt - detectedAt)` for acknowledged incidents detected in the period.

## 11. Incident Lifecycle Explanation

1. **Detection (`OPEN`):** Triggered when `consecutiveFailures >= failureThreshold`. A partial unique index prevents duplicate active incidents for the same service. An `INCIDENT_CREATED` notification is generated.
2. **Acknowledgement (`ACKNOWLEDGED`):** An operator acknowledges the incident via `PATCH /api/incidents/:id/acknowledge`, recording `acknowledgedAt`, an activity timeline entry, and an `INCIDENT_ACKNOWLEDGED` notification.
3. **Resolution (`RESOLVED`):**
   - **Automatic Recovery:** When `consecutiveSuccesses >= recoveryThreshold` on a `DOWN` service, the worker transitions the service to `UP` (or `DEGRADED` if slow), resolves the active incident (`resolvedBy: 'worker_auto_recovery'`), appends to `activityHistory`, and creates `INCIDENT_RESOLVED` + `SERVICE_RECOVERED` notifications.
   - **Manual Resolution:** Operators can manually resolve an incident with a resolution note (`resolvedBy: 'user_manual'`).

## 12. Installation Instructions

```bash
# 1. Install backend dependencies
cd server && npm install

# 2. Install frontend dependencies
cd ../client && npm install
```

Ensure MongoDB is running locally (e.g., `mongod` on `127.0.0.1:27017` or via MongoDB Atlas).

## 13. Environment Configuration

Copy `.env.example` files and configure values:

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Key variables in `server/.env`:
- `PORT=5000`
- `MONGODB_URI=mongodb://127.0.0.1:27017/devopspulse`
- `JWT_SECRET=<at-least-16-chars-random-secret>`
- `CLIENT_ORIGIN=http://localhost:5173`
- `ALLOW_LOCALHOST_MONITORING=false` (set `true` only if testing against `/api/test-targets/*` on localhost)

## 14. How to Run Frontend, Backend, and Worker

Run each process in its own terminal:

```bash
# Terminal 1: Express API Server
cd server && npm run dev

# Terminal 2: Background Monitoring Worker
cd server && npm run worker:dev

# Terminal 3: React + Vite Frontend
cd client && npm run dev
```

Open `http://localhost:5173` in your browser.

## 15. How to Run Tests

Backend tests use Vitest, Supertest, and `mongodb-memory-server` (no external MongoDB instance required):

```bash
cd server && npm test
```

Frontend production build and linter:

```bash
cd client && npm run build && npm run lint
```

## 16. Demo Instructions

To populate realistic demo data (without hardcoding anything in the app):

```bash
# Ensure MongoDB is running and server/.env has ALLOW_LOCALHOST_MONITORING=true
cd server && npm run seed
```

Sign in at `http://localhost:5173/login` with:
- **Email:** `demo@devopspulse.io`
- **Password:** `DemoPass123!`

The seed script registers 3 services pointing to deterministic test endpoints (`/api/test-targets/healthy`, `/api/test-targets/slow`, `/api/test-targets/fail-503`). You can flip `/api/test-targets/recovery/state` (`{ "healthy": true }`) to observe live automatic recovery.

## 17. Screenshots Section

Live Deployment:
- **Frontend:** https://dev-ops-pulse-vb3r.vercel.app/
- **Backend API:** https://dev-ops-pulse.vercel.app/

### Public Landing Page (`/`)
![DevOpsPulse Landing Page](docs/screenshots/landing.png)

### Operations Overview Dashboard (`/dashboard`)
![DevOpsPulse Operations Dashboard](docs/screenshots/dashboard.png)

### Monitored Services (`/services`)
![DevOpsPulse Services](docs/screenshots/services.png)

### Service Details & Check History (`/services/:id`)
![DevOpsPulse Service Details](docs/screenshots/service-details.png)

### Incident Management (`/incidents`)
![DevOpsPulse Incidents](docs/screenshots/incidents.png)

### Incident Details & Lifecycle Timeline (`/incidents/:id`)
![DevOpsPulse Incident Details](docs/screenshots/incident-details.png)

### In-App Notifications (`/notifications`)
![DevOpsPulse Notifications](docs/screenshots/notifications.png)

## 18. Known Limitations

- Single-region monitoring: Checks originate from the worker host rather than distributed geographic probes.
- In-app notifications only: Email, Slack, and webhook integrations are not included in this scope.
- Localhost monitoring requires `ALLOW_LOCALHOST_MONITORING=true` in `.env` when testing against local `/api/test-targets/*` endpoints.

## 19. Future Improvements

- Multi-region probe workers with regional latency breakdown.
- Pluggable alert channels (Slack, PagerDuty, Email webhooks).
- Custom HTTP headers and JSONPath assertions per service.
- Public status page sharing per user/team.

---

## AI-Assisted Development Log (Code0 VS Code Extension)

1. **SSRF Guard Security Audit (`Code0`):**
   - *Prompt/Goal:* Review `server/src/utils/ssrfGuard.js` for edge cases in IPv4/IPv6 CIDR blocking, DNS rebinding, and redirect handling.
   - *Code0 Findings:* Confirmed `maxRedirects: 0` in `executeHttpHealthCheck` blocks 3xx redirects and `validateSafeUrl` catches DNS rebinding between ticks, but identified IPv6-mapped/embedded-IPv4 notations (`::ffff:7f00:1`, `::127.0.0.1`, `0:0:0:0:0:0:0:1`, `64:ff9b::7f00:1`, `2002:7f00:1::`, `2001:db8::1`) that could bypass string-prefix checks.
   - *Verified & Outcome:* Expanded `isPrivateOrReservedIp` in `ssrfGuard.js` with full 8-group IPv6 normalization (`expandIpv6ToGroups`) covering IPv4-mapped, IPv4-compatible, NAT64, 6to4, and documentation prefixes, and added Vitest assertions for each bypass vector.
2. **Concurrency & Worker Lock Verification (`Code0`):**
   - *Prompt/Goal:* Analyze how `acquireDueServices` in `server/src/services/monitoringEngine.js` prevents overlapping checks and whether `lockExpiresAt` recovers from a crashed worker.
   - *Code0 Findings:* Confirmed atomic `findOneAndUpdate` with `{ $or: [{ isChecking: false }, { lockExpiresAt: { $lte: now } }] }` prevents overlapping checks and recovers within 45s after a crash; noted lock release used `try/catch` rather than `finally`.
   - *Verified & Outcome:* Refactored `processServiceCheck` to release locks in a `finally` block and added a test verifying expired-lock re-claiming and 302 redirect blocking.
3. **MongoDB Aggregation Analytics & Test Coverage (`Code0`):**
   - *Prompt/Goal:* Review `computePercentile` and `aggregateCheckStats` in `server/src/services/metricsService.js` and suggest missing edge-case tests in `server/tests/apiAndMonitoring.test.js`.
   - *Code0 Findings:* Verified nearest-rank P95 formula (`Math.ceil((percentile/100) * n) - 1`), null-safe empty-check handling, and suggested additional edge-case tests for expired locks, 302 redirects, and IPv6 SSRF notations.
   - *Verified & Outcome:* Added the suggested edge-case tests and ran `cd server && npm test` (11/11 integration tests passing).
4. **Dark-First React Dashboard & Vercel Deployment:**
   - *Prompt/Goal:* Build the 10-page SaaS UI, public landing page, and deploy both frontend and serverless backend to Vercel.
   - *Implemented:* Built `client/src/pages/*`, `server/api/index.js`, and normalized CORS origins in `server/src/app.js`.
   - *Verified:* Verified `cd client && npm run build && npm run lint` (0 errors) and captured live screenshots from `https://dev-ops-pulse-vb3r.vercel.app/`.
