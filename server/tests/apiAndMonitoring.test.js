import http from 'node:http';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { CheckResult } from '../src/models/CheckResult.js';
import { Incident } from '../src/models/Incident.js';
import { Notification } from '../src/models/Notification.js';
import { Service } from '../src/models/Service.js';
import { acquireDueServices, runMonitoringCycle } from '../src/services/monitoringEngine.js';
import { validateSafeUrl } from '../src/utils/ssrfGuard.js';
import { clearTestDb, startTestDb, stopTestDb } from './setup.js';

let app;
let targetServer;
let targetBaseUrl;
let recoveryHealthy = false;

beforeAll(async () => {
  await startTestDb();
  app = createApp();

  // Start a deterministic local HTTP server for health-check target testing
  targetServer = http.createServer((req, res) => {
    if (req.url === '/healthy') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'ok' }));
      return;
    }
    if (req.url === '/fail-500') {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'internal failure' }));
      return;
    }
    if (req.url === '/fail-503') {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'service unavailable' }));
      return;
    }
    if (req.url === '/slow') {
      setTimeout(() => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'slow-ok' }));
      }, 220);
      return;
    }
    if (req.url === '/timeout') {
      setTimeout(() => {
        if (!res.writableEnded) {
          res.writeHead(200);
          res.end('too late');
        }
      }, 2500);
      return;
    }
    if (req.url === '/recovery') {
      if (recoveryHealthy) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'recovered' }));
      } else {
        res.writeHead(503, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'down' }));
      }
      return;
    }
    if (req.url === '/redirect-local') {
      res.writeHead(302, { Location: 'http://169.254.169.254/latest/meta-data/' });
      res.end();
      return;
    }
    res.writeHead(404);
    res.end('not found');
  });

  await new Promise((resolve) => {
    targetServer.listen(0, '127.0.0.1', () => {
      const addr = targetServer.address();
      targetBaseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

beforeEach(async () => {
  await clearTestDb();
  recoveryHealthy = false;
});

afterAll(async () => {
  await new Promise((resolve) => targetServer.close(resolve));
  await stopTestDb();
});

async function registerUser(email = 'alice@example.com', name = 'Alice', password = 'Password123!') {
  const res = await request(app).post('/api/auth/register').send({ name, email, password });
  return res.body.data;
}

describe('Authentication & Authorization', () => {
  it('registers a user, logs in, and rejects invalid credentials', async () => {
    const reg = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Alice', email: 'alice@dev.io', password: 'Password123!' });

    expect(reg.status).toBe(201);
    expect(reg.body.success).toBe(true);
    expect(reg.body.data.token).toBeTruthy();
    expect(reg.body.data.user.passwordHash).toBeUndefined();

    const loginOk = await request(app)
      .post('/api/auth/login')
      .send({ email: 'alice@dev.io', password: 'Password123!' });
    expect(loginOk.status).toBe(200);
    expect(loginOk.body.data.token).toBeTruthy();

    const loginBad = await request(app)
      .post('/api/auth/login')
      .send({ email: 'alice@dev.io', password: 'WrongPassword!' });
    expect(loginBad.status).toBe(401);
  });

  it('protects private routes and isolates resources between users', async () => {
    const unauth = await request(app).get('/api/services');
    expect(unauth.status).toBe(401);

    const alice = await registerUser('alice@dev.io', 'Alice');
    const bob = await registerUser('bob@dev.io', 'Bob');

    const created = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${alice.token}`)
      .send({
        name: 'Alice API',
        url: `${targetBaseUrl}/healthy`,
      });
    expect(created.status).toBe(201);
    const serviceId = created.body.data.service._id;

    // Bob cannot read, update, or delete Alice's service
    const bobList = await request(app)
      .get('/api/services')
      .set('Authorization', `Bearer ${bob.token}`);
    expect(bobList.status).toBe(200);
    expect(bobList.body.data.services).toHaveLength(0);

    const bobGet = await request(app)
      .get(`/api/services/${serviceId}`)
      .set('Authorization', `Bearer ${bob.token}`);
    expect(bobGet.status).toBe(404);

    const bobDelete = await request(app)
      .delete(`/api/services/${serviceId}`)
      .set('Authorization', `Bearer ${bob.token}`);
    expect(bobDelete.status).toBe(404);
  });
});

describe('Service Validation & SSRF Protection', () => {
  it('blocks private IPs, metadata endpoints, and localhost when disabled', async () => {
    await expect(
      validateSafeUrl('http://169.254.169.254/latest/meta-data/', { resolveDns: false, allowLocalhost: false })
    ).rejects.toThrow();

    await expect(
      validateSafeUrl('http://10.0.0.5/health', { resolveDns: false, allowLocalhost: false })
    ).rejects.toThrow();

    await expect(
      validateSafeUrl('http://192.168.1.1/admin', { resolveDns: false, allowLocalhost: false })
    ).rejects.toThrow();

    await expect(
      validateSafeUrl('http://localhost:5000/api/health', { resolveDns: false, allowLocalhost: false })
    ).rejects.toThrow();

    await expect(
      validateSafeUrl('ftp://example.com/file', { resolveDns: false, allowLocalhost: false })
    ).rejects.toThrow();

    await expect(
      validateSafeUrl('http://[::ffff:7f00:1]/', { resolveDns: false, allowLocalhost: false })
    ).rejects.toThrow();

    await expect(
      validateSafeUrl('http://[::ffff:127.0.0.1]/', { resolveDns: false, allowLocalhost: false })
    ).rejects.toThrow();

    await expect(
      validateSafeUrl('http://[::127.0.0.1]/', { resolveDns: false, allowLocalhost: false })
    ).rejects.toThrow();

    await expect(
      validateSafeUrl('http://[0:0:0:0:0:0:0:1]/', { resolveDns: false, allowLocalhost: false })
    ).rejects.toThrow();

    await expect(
      validateSafeUrl('http://[64:ff9b::7f00:1]/', { resolveDns: false, allowLocalhost: false })
    ).rejects.toThrow();

    await expect(
      validateSafeUrl('http://[2002:7f00:1::]/', { resolveDns: false, allowLocalhost: false })
    ).rejects.toThrow();

    await expect(
      validateSafeUrl('http://[2001:db8::1]/', { resolveDns: false, allowLocalhost: false })
    ).rejects.toThrow();
  });

  it('validates service creation fields', async () => {
    const alice = await registerUser();
    const invalid = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${alice.token}`)
      .send({
        name: 'A',
        url: 'not-a-url',
        intervalSeconds: 2,
      });

    expect(invalid.status).toBe(400);
    expect(invalid.body.success).toBe(false);
  });
});

describe('Monitoring Engine, Failure/Recovery & Incident Lifecycle', () => {
  it('records successful health checks and enforces body substring criteria', async () => {
    const alice = await registerUser();

    const svcRes = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${alice.token}`)
      .send({
        name: 'Healthy Service',
        url: `${targetBaseUrl}/healthy`,
        expectedStatus: 200,
        expectedBodySubstring: '"status":"ok"',
      });
    expect(svcRes.status).toBe(201);

    const summary = await runMonitoringCycle();
    expect(summary.executed).toBe(1);

    const updated = await Service.findById(svcRes.body.data.service._id);
    expect(updated.status).toBe('UP');
    expect(updated.consecutiveSuccesses).toBe(1);
    expect(updated.lastStatusCode).toBe(200);
    expect(updated.lastResponseTimeMs).toBeGreaterThan(0);

    // Now test body criteria failure on HTTP 200
    updated.expectedBodySubstring = 'MISSING_TOKEN';
    updated.nextCheckAt = new Date(Date.now() - 1000);
    await updated.save();

    await runMonitoringCycle();
    const afterBodyFail = await Service.findById(updated._id);
    expect(afterBodyFail.consecutiveFailures).toBe(1);
    expect(afterBodyFail.status).toBe('DEGRADED');
  });

  it('handles HTTP 500, connection failures, and request timeouts', async () => {
    const alice = await registerUser();

    const s500 = await Service.create({
      owner: alice.user._id,
      name: 'Err 500',
      url: `${targetBaseUrl}/fail-500`,
      failureThreshold: 2,
      nextCheckAt: new Date(Date.now() - 1000),
    });

    const sTimeout = await Service.create({
      owner: alice.user._id,
      name: 'Timeout Svc',
      url: `${targetBaseUrl}/timeout`,
      timeoutMs: 500,
      failureThreshold: 2,
      nextCheckAt: new Date(Date.now() - 1000),
    });

    const sConnRefused = await Service.create({
      owner: alice.user._id,
      name: 'Conn Refused',
      url: 'http://127.0.0.1:59999/health',
      timeoutMs: 1000,
      failureThreshold: 2,
      nextCheckAt: new Date(Date.now() - 1000),
    });

    await runMonitoringCycle();

    const check500 = await CheckResult.findOne({ service: s500._id });
    expect(check500.outcome).toBe('failure');
    expect(check500.statusCode).toBe(500);

    const checkTimeout = await CheckResult.findOne({ service: sTimeout._id });
    expect(checkTimeout.outcome).toBe('timeout');

    const checkConn = await CheckResult.findOne({ service: sConnRefused._id });
    expect(checkConn.outcome).toBe('failure');
    expect(checkConn.errorMessage).toBeTruthy();
  });

  it('detects failure threshold, prevents duplicate incidents, and auto-resolves on recovery', async () => {
    const alice = await registerUser();

    const svc = await Service.create({
      owner: alice.user._id,
      name: 'Recovery Target',
      url: `${targetBaseUrl}/recovery`,
      intervalSeconds: 30,
      failureThreshold: 3,
      recoveryThreshold: 2,
      nextCheckAt: new Date(Date.now() - 1000),
    });

    // 3 consecutive failures -> DOWN + 1 OPEN incident
    for (let i = 0; i < 3; i += 1) {
      await Service.updateOne({ _id: svc._id }, { $set: { nextCheckAt: new Date(Date.now() - 1000) } });
      await runMonitoringCycle();
    }

    let current = await Service.findById(svc._id);
    expect(current.status).toBe('DOWN');
    expect(current.consecutiveFailures).toBe(3);

    let incidents = await Incident.find({ service: svc._id });
    expect(incidents).toHaveLength(1);
    expect(incidents[0].status).toBe('OPEN');

    // 4th failure -> must NOT create a duplicate incident
    await Service.updateOne({ _id: svc._id }, { $set: { nextCheckAt: new Date(Date.now() - 1000) } });
    await runMonitoringCycle();
    incidents = await Incident.find({ service: svc._id });
    expect(incidents).toHaveLength(1);

    // Operator acknowledges incident via API
    const ackRes = await request(app)
      .patch(`/api/incidents/${incidents[0]._id}/acknowledge`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ note: 'Investigating upstream DB' });
    expect(ackRes.status).toBe(200);
    expect(ackRes.body.data.incident.status).toBe('ACKNOWLEDGED');
    expect(ackRes.body.data.incident.acknowledgedAt).toBeTruthy();

    // Flip target to healthy and run 1st recovery check (threshold is 2 -> still DOWN)
    recoveryHealthy = true;
    await Service.updateOne({ _id: svc._id }, { $set: { nextCheckAt: new Date(Date.now() - 1000) } });
    await runMonitoringCycle();
    current = await Service.findById(svc._id);
    expect(current.status).toBe('DOWN');
    expect(current.consecutiveSuccesses).toBe(1);

    // 2nd recovery check -> UP + incident auto-resolved with activity record
    await Service.updateOne({ _id: svc._id }, { $set: { nextCheckAt: new Date(Date.now() - 1000) } });
    await runMonitoringCycle();
    current = await Service.findById(svc._id);
    expect(current.status).toBe('UP');

    const resolvedInc = await Incident.findById(incidents[0]._id);
    expect(resolvedInc.status).toBe('RESOLVED');
    expect(resolvedInc.resolvedBy).toBe('worker_auto_recovery');
    expect(resolvedInc.resolvedAt).toBeTruthy();
    expect(resolvedInc.activityHistory.length).toBeGreaterThanOrEqual(3);

    const notifications = await Notification.find({ owner: alice.user._id });
    expect(notifications.some((n) => n.type === 'INCIDENT_CREATED')).toBe(true);
    expect(notifications.some((n) => n.type === 'INCIDENT_ACKNOWLEDGED')).toBe(true);
    expect(notifications.some((n) => n.type === 'INCIDENT_RESOLVED')).toBe(true);
    expect(notifications.some((n) => n.type === 'SERVICE_RECOVERED')).toBe(true);
  });

  it('supports manual incident resolution', async () => {
    const alice = await registerUser();
    const svc = await Service.create({
      owner: alice.user._id,
      name: 'Manual Resolve Svc',
      url: `${targetBaseUrl}/fail-503`,
      failureThreshold: 1,
      nextCheckAt: new Date(Date.now() - 1000),
    });

    await runMonitoringCycle();
    const inc = await Incident.findOne({ service: svc._id });
    expect(inc).toBeTruthy();

    const res = await request(app)
      .patch(`/api/incidents/${inc._id}/resolve`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ resolutionNote: 'Rolled back deployment' });
    expect(res.status).toBe(200);
    expect(res.body.data.incident.status).toBe('RESOLVED');
    expect(res.body.data.incident.resolvedBy).toBe('user_manual');
  });
});

describe('Metrics & Analytics Calculations', () => {
  it('computes accurate uptime %, P95 response time, and MTTR from persisted records', async () => {
    const alice = await registerUser();
    const svc = await Service.create({
      owner: alice.user._id,
      name: 'Analytics Svc',
      url: `${targetBaseUrl}/healthy`,
    });

    const now = Date.now();
    // Insert 20 checks: 18 success, 2 failure -> 90% uptime
    // Latencies: 10, 20, ..., 200 -> 95th percentile (nearest rank ceil(0.95 * 20) = 19th -> 190ms)
    const checks = Array.from({ length: 20 }, (_, idx) => ({
      service: svc._id,
      owner: alice.user._id,
      checkedAt: new Date(now - (20 - idx) * 60_000),
      outcome: idx < 18 ? 'success' : 'failure',
      statusCode: idx < 18 ? 200 : 503,
      responseTimeMs: (idx + 1) * 10,
      serviceStatusAfter: idx < 18 ? 'UP' : 'DOWN',
      isHealthy: idx < 18,
    }));
    await CheckResult.insertMany(checks);

    // Insert 2 resolved incidents: 10 min and 20 min -> MTTR = 15 min (900,000ms)
    await Incident.create([
      {
        incidentNumber: 'INC-TEST-001',
        service: svc._id,
        owner: alice.user._id,
        title: 'Outage 1',
        status: 'RESOLVED',
        detectedAt: new Date(now - 60 * 60_000),
        acknowledgedAt: new Date(now - 55 * 60_000),
        resolvedAt: new Date(now - 50 * 60_000),
      },
      {
        incidentNumber: 'INC-TEST-002',
        service: svc._id,
        owner: alice.user._id,
        title: 'Outage 2',
        status: 'RESOLVED',
        detectedAt: new Date(now - 40 * 60_000),
        acknowledgedAt: new Date(now - 30 * 60_000),
        resolvedAt: new Date(now - 20 * 60_000),
      },
    ]);

    const res = await request(app)
      .get('/api/analytics/dashboard?period=24h')
      .set('Authorization', `Bearer ${alice.token}`);

    expect(res.status).toBe(200);
    const { metrics } = res.body.data;
    expect(metrics.totalChecks).toBe(20);
    expect(metrics.successfulChecks).toBe(18);
    expect(metrics.failedChecks).toBe(2);
    expect(metrics.checkBasedUptimePercent).toBe(90);
    expect(metrics.minResponseTimeMs).toBe(10);
    expect(metrics.maxResponseTimeMs).toBe(200);
    expect(metrics.p95ResponseTimeMs).toBe(190);
    expect(metrics.mttrMs).toBe(900_000);
    expect(metrics.mttaMs).toBe(450_000);
    expect(metrics.totalDowntimeMs).toBe(1_800_000);
  });

  it('prevents overlapping checks via atomic service locks and paginates check history', async () => {
    const alice = await registerUser();
    const svc = await Service.create({
      owner: alice.user._id,
      name: 'Lock & Pagination Svc',
      url: `${targetBaseUrl}/healthy`,
      nextCheckAt: new Date(Date.now() - 1000),
    });

    // Two concurrent acquireDueServices calls must only claim the service once
    const [batchA, batchB] = await Promise.all([acquireDueServices(5), acquireDueServices(5)]);
    const totalClaimed = batchA.length + batchB.length;
    expect(totalClaimed).toBe(1);

    // Release lock and insert 25 checks to test pagination
    await Service.updateOne({ _id: svc._id }, { $set: { isChecking: false, lockExpiresAt: null } });
    const now = Date.now();
    await CheckResult.insertMany(
      Array.from({ length: 25 }, (_, i) => ({
        service: svc._id,
        owner: alice.user._id,
        checkedAt: new Date(now - i * 1000),
        outcome: 'success',
        statusCode: 200,
        responseTimeMs: 25,
        serviceStatusAfter: 'UP',
        isHealthy: true,
      }))
    );

    const page1 = await request(app)
      .get(`/api/services/${svc._id}/checks?page=1&limit=10`)
      .set('Authorization', `Bearer ${alice.token}`);
    expect(page1.status).toBe(200);
    expect(page1.body.data.checks).toHaveLength(10);
    expect(page1.body.meta.total).toBe(25);
    expect(page1.body.meta.totalPages).toBe(3);

    const page3 = await request(app)
      .get(`/api/services/${svc._id}/checks?page=3&limit=10`)
      .set('Authorization', `Bearer ${alice.token}`);
    expect(page3.status).toBe(200);
    expect(page3.body.data.checks).toHaveLength(5);
  });

  it('re-claims expired worker locks and blocks HTTP 302 redirects', async () => {
    const alice = await registerUser();
    const expiredSvc = await Service.create({
      owner: alice.user._id,
      name: 'Expired Lock Redirect Svc',
      url: `${targetBaseUrl}/redirect-local`,
      isChecking: true,
      lockExpiresAt: new Date(Date.now() - 5000),
      nextCheckAt: new Date(Date.now() - 5000),
    });

    const summary = await runMonitoringCycle();
    expect(summary.executed).toBe(1);

    const check = await CheckResult.findOne({ service: expiredSvc._id });
    expect(check.outcome).toBe('failure');
    expect(check.errorMessage).toContain('redirect');
  });
});
