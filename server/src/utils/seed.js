import bcrypt from 'bcrypt';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { CheckResult } from '../models/CheckResult.js';
import { Incident } from '../models/Incident.js';
import { Notification } from '../models/Notification.js';
import { Service } from '../models/Service.js';
import { User } from '../models/User.js';

async function seed() {
  await connectDatabase(env.mongodbUri);
  console.log('[Seed] Connected to MongoDB.');

  const demoEmail = 'demo@devopspulse.io';
  let user = await User.findOne({ email: demoEmail });

  if (!user) {
    const passwordHash = await bcrypt.hash('DemoPass123!', 12);
    user = await User.create({
      name: 'Demo Operator',
      email: demoEmail,
      passwordHash,
      role: 'user',
    });
    console.log(`[Seed] Created demo user: ${demoEmail} / DemoPass123!`);
  } else {
    console.log(`[Seed] Using existing demo user: ${demoEmail}`);
  }

  const existingServices = await Service.countDocuments({ owner: user._id });
  if (existingServices > 0) {
    console.log('[Seed] Demo services already exist, skipping duplicate seed.');
    await disconnectDatabase();
    return;
  }

  const now = Date.now();
  const baseApi = `http://127.0.0.1:${env.port}/api/test-targets`;

  const services = await Service.create([
    {
      owner: user._id,
      name: 'Core Auth API',
      description: 'Deterministic healthy endpoint for local demo',
      url: `${baseApi}/healthy`,
      method: 'GET',
      expectedStatus: 200,
      expectedBodySubstring: '"status":"ok"',
      intervalSeconds: 30,
      timeoutMs: 5000,
      failureThreshold: 3,
      recoveryThreshold: 2,
      status: 'UP',
      lastCheckedAt: new Date(now - 20_000),
      lastSuccessfulCheckAt: new Date(now - 20_000),
      lastResponseTimeMs: 42,
      lastStatusCode: 200,
    },
    {
      owner: user._id,
      name: 'Checkout Worker',
      description: 'Simulates elevated latency (degraded state)',
      url: `${baseApi}/slow?delayMs=350`,
      method: 'GET',
      expectedStatus: 200,
      degradedLatencyMs: 250,
      intervalSeconds: 30,
      timeoutMs: 5000,
      failureThreshold: 3,
      recoveryThreshold: 2,
      status: 'DEGRADED',
      lastCheckedAt: new Date(now - 15_000),
      lastSuccessfulCheckAt: new Date(now - 15_000),
      lastResponseTimeMs: 365,
      lastStatusCode: 200,
    },
    {
      owner: user._id,
      name: 'Billing Webhook',
      description: 'Simulates 503 outage for incident workflow demo',
      url: `${baseApi}/fail-503`,
      method: 'GET',
      expectedStatus: 200,
      intervalSeconds: 30,
      timeoutMs: 5000,
      failureThreshold: 3,
      recoveryThreshold: 2,
      status: 'DOWN',
      consecutiveFailures: 3,
      lastCheckedAt: new Date(now - 10_000),
      lastResponseTimeMs: 18,
      lastStatusCode: 503,
      lastError: 'HTTP 503 received (expected 200)',
    },
  ]);

  const checkDocs = [];
  for (let i = 0; i < 12; i += 1) {
    const t = new Date(now - (12 - i) * 30 * 60_000);
    checkDocs.push(
      {
        service: services[0]._id,
        owner: user._id,
        checkedAt: t,
        outcome: 'success',
        statusCode: 200,
        responseTimeMs: 35 + (i % 5) * 4,
        serviceStatusAfter: 'UP',
        isHealthy: true,
      },
      {
        service: services[1]._id,
        owner: user._id,
        checkedAt: t,
        outcome: 'success',
        statusCode: 200,
        responseTimeMs: 320 + (i % 4) * 25,
        serviceStatusAfter: 'DEGRADED',
        isHealthy: true,
      }
    );
  }
  await CheckResult.insertMany(checkDocs);

  const incident = await Incident.create({
    incidentNumber: 'INC-DEMO-0001',
    service: services[2]._id,
    owner: user._id,
    title: 'Billing Webhook is DOWN',
    description: 'Service crossed failure threshold of 3 consecutive checks.',
    severity: 'CRITICAL',
    status: 'OPEN',
    detectedAt: new Date(now - 15 * 60_000),
    rootCause: 'HTTP 503 received (expected 200)',
    activityHistory: [
      {
        action: 'INCIDENT_CREATED',
        actor: 'monitor-worker',
        message: 'Incident opened automatically after 3 consecutive failures.',
        timestamp: new Date(now - 15 * 60_000),
      },
    ],
  });

  await Notification.create({
    owner: user._id,
    type: 'INCIDENT_CREATED',
    title: `Incident ${incident.incidentNumber}: Billing Webhook is DOWN`,
    message: 'HTTP 503 received (expected 200)',
    service: services[2]._id,
    incident: incident._id,
  });

  console.log('[Seed] Seeded 3 services, 24 check results, 1 active incident, and 1 notification.');
  await disconnectDatabase();
}

seed().catch((err) => {
  console.error('[Seed] Failed:', err);
  process.exit(1);
});
