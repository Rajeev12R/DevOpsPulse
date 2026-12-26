import cron from 'node-cron';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env, validateEnv } from '../config/env.js';
import { WorkerHeartbeat } from '../models/WorkerHeartbeat.js';
import { runMonitoringCycle } from '../services/monitoringEngine.js';

let isCycleRunning = false;
let cronTask = null;
let intervalHandle = null;

async function executeTick() {
  if (isCycleRunning) {
    return;
  }

  isCycleRunning = true;
  try {
    const summary = await runMonitoringCycle({
      concurrency: env.workerConcurrency,
    });
    if (summary.dueCount > 0) {
      console.log(
        `[MonitorWorker] Checked ${summary.executed}/${summary.dueCount} due service(s) in ${summary.durationMs}ms (errors: ${summary.errors})`
      );
    }
  } catch (err) {
    console.error('[MonitorWorker] Cycle error:', err.message);
    try {
      await WorkerHeartbeat.findOneAndUpdate(
        { workerId: 'primary-worker' },
        {
          $set: {
            status: 'ERROR',
            lastBeatAt: new Date(),
            lastError: err.message,
          },
        },
        { upsert: true }
      );
    } catch {
      // Ignore heartbeat write error if DB is temporarily unreachable
    }
  } finally {
    isCycleRunning = false;
  }
}

async function shutdown(signal) {
  console.log(`[MonitorWorker] Received ${signal}, shutting down gracefully...`);
  if (cronTask) cronTask.stop();
  if (intervalHandle) clearInterval(intervalHandle);

  try {
    await WorkerHeartbeat.findOneAndUpdate(
      { workerId: 'primary-worker' },
      { $set: { status: 'STOPPED', lastBeatAt: new Date() } }
    );
    await disconnectDatabase();
  } catch (err) {
    console.error('[MonitorWorker] Error during shutdown:', err.message);
  }
  process.exit(0);
}

async function startWorker() {
  validateEnv();
  await connectDatabase();
  console.log('[MonitorWorker] Connected to MongoDB.');

  await WorkerHeartbeat.findOneAndUpdate(
    { workerId: 'primary-worker' },
    {
      $set: {
        status: 'RUNNING',
        startedAt: new Date(),
        lastBeatAt: new Date(),
        lastError: null,
      },
    },
    { upsert: true }
  );

  // Run an initial tick immediately on startup
  await executeTick();

  const tickSec = env.workerTickIntervalSeconds;
  if (tickSec <= 59) {
    const cronExpr = `*/${tickSec} * * * * *`;
    cronTask = cron.schedule(cronExpr, executeTick);
    console.log(`[MonitorWorker] Scheduled via node-cron (${cronExpr}), concurrency=${env.workerConcurrency}`);
  } else {
    intervalHandle = setInterval(executeTick, tickSec * 1000);
    console.log(`[MonitorWorker] Scheduled every ${tickSec}s, concurrency=${env.workerConcurrency}`);
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startWorker().catch((err) => {
  console.error('[MonitorWorker] Fatal startup error:', err);
  process.exit(1);
});
