import { env } from '../config/env.js';
import { CheckResult } from '../models/CheckResult.js';
import { Notification } from '../models/Notification.js';
import { Service } from '../models/Service.js';
import { WorkerHeartbeat } from '../models/WorkerHeartbeat.js';
import { executeHttpHealthCheck } from './healthCheckExecutor.js';
import { autoResolveActiveIncident, createIncidentIfNoneActive } from './incidentService.js';

/**
 * Atomically claims due services using findOneAndUpdate to prevent
 * overlapping checks for the same service across concurrent ticks/workers.
 */
export async function acquireDueServices(maxBatchSize = 20) {
  const claimed = [];
  const now = new Date();

  for (let i = 0; i < maxBatchSize; i += 1) {
    const lockUntil = new Date(now.getTime() + 45_000);
    const service = await Service.findOneAndUpdate(
      {
        isEnabled: true,
        nextCheckAt: { $lte: now },
        $or: [{ isChecking: false }, { lockExpiresAt: { $lte: now } }],
      },
      {
        $set: {
          isChecking: true,
          lockExpiresAt: lockUntil,
        },
      },
      {
        sort: { nextCheckAt: 1 },
        returnDocument: 'after',
      }
    );

    if (!service) break;
    claimed.push(service);
  }

  return claimed;
}

/**
 * Processes a single claimed service check, updates consecutive counters,
 * transitions service state (UP / DEGRADED / DOWN), creates or resolves incidents,
 * and persists the CheckResult.
 */
export async function processServiceCheck(service, executor = executeHttpHealthCheck) {
  const now = new Date();

  let lockReleased = false;
  try {
    const result = await executor(service);
    const previousStatus = service.status;

    service.lastCheckedAt = now;
    service.lastResponseTimeMs = result.responseTimeMs;
    service.lastStatusCode = result.statusCode;
    service.lastError = result.errorMessage;
    service.nextCheckAt = new Date(now.getTime() + service.intervalSeconds * 1000);

    if (result.isHealthy) {
      service.consecutiveFailures = 0;
      service.consecutiveSuccesses += 1;
      service.lastSuccessfulCheckAt = now;

      if (previousStatus === 'DOWN') {
        if (service.consecutiveSuccesses >= service.recoveryThreshold) {
          service.status = result.isDegraded ? 'DEGRADED' : 'UP';
          await autoResolveActiveIncident({
            service,
            consecutiveSuccesses: service.consecutiveSuccesses,
          });
        } else {
          service.status = 'DOWN';
        }
      } else {
        service.status = result.isDegraded ? 'DEGRADED' : 'UP';
        if (previousStatus === 'UP' && service.status === 'DEGRADED') {
          await Notification.create({
            owner: service.owner,
            type: 'SERVICE_DEGRADED',
            title: `${service.name} is DEGRADED`,
            message: `Response time (${result.responseTimeMs}ms) exceeded degraded threshold (${service.degradedLatencyMs}ms).`,
            service: service._id,
          });
        }
      }
    } else {
      service.consecutiveSuccesses = 0;
      service.consecutiveFailures += 1;

      if (service.consecutiveFailures >= service.failureThreshold) {
        service.status = 'DOWN';
        await createIncidentIfNoneActive({
          service,
          reason: result.errorMessage || result.failureReason,
          outcome: result.outcome,
          statusCode: result.statusCode,
        });
      } else if (previousStatus === 'UP') {
        // Pre-threshold transient failure puts service in DEGRADED until threshold or recovery
        service.status = 'DEGRADED';
      }
    }

    service.isChecking = false;
    service.lockExpiresAt = null;
    await service.save();
    lockReleased = true;

    const checkRecord = await CheckResult.create({
      service: service._id,
      owner: service.owner,
      checkedAt: now,
      outcome: result.outcome,
      statusCode: result.statusCode,
      responseTimeMs: result.responseTimeMs,
      errorMessage: result.errorMessage,
      failureReason: result.failureReason,
      serviceStatusAfter: service.status,
      isHealthy: result.isHealthy,
    });

    return { service, checkRecord, result };
  } finally {
    if (!lockReleased) {
      await Service.updateOne(
        { _id: service._id },
        {
          $set: {
            isChecking: false,
            lockExpiresAt: null,
            nextCheckAt: new Date(Date.now() + service.intervalSeconds * 1000),
          },
        }
      );
    }
  }
}

/**
 * Runs a bounded-concurrency monitoring cycle over all due services.
 */
export async function runMonitoringCycle({
  concurrency = env.workerConcurrency,
  maxBatchSize = 50,
  executor = executeHttpHealthCheck,
} = {}) {
  const cycleStart = Date.now();
  const dueServices = await acquireDueServices(maxBatchSize);

  let executed = 0;
  let errors = 0;
  let cursor = 0;

  const workerCount = Math.min(concurrency, dueServices.length);
  const runners = Array.from({ length: workerCount }, async () => {
    while (cursor < dueServices.length) {
      const idx = cursor;
      cursor += 1;
      const service = dueServices[idx];
      let lockReleased = false;
  try {
        await processServiceCheck(service, executor);
        executed += 1;
      } catch (err) {
        errors += 1;
        if (env.nodeEnv !== 'test') {
          console.error(`[Worker] Failed check for service ${service._id}:`, err.message);
        }
      }
    }
  });

  await Promise.all(runners);

  const durationMs = Date.now() - cycleStart;
  await WorkerHeartbeat.findOneAndUpdate(
    { workerId: 'primary-worker' },
    {
      $set: {
        status: errors > 0 && executed === 0 ? 'ERROR' : 'RUNNING',
        lastBeatAt: new Date(),
        lastRunDurationMs: durationMs,
        lastBatchSize: dueServices.length,
        lastError: errors > 0 ? `${errors} check(s) encountered internal errors` : null,
      },
      $inc: {
        checksExecutedTotal: executed,
      },
      $setOnInsert: {
        startedAt: new Date(),
      },
    },
    { upsert: true, returnDocument: 'after' }
  );

  return {
    dueCount: dueServices.length,
    executed,
    errors,
    durationMs,
  };
}
