import mongoose from 'mongoose';
import { CheckResult } from '../models/CheckResult.js';
import { Incident } from '../models/Incident.js';
import { Service } from '../models/Service.js';
import { WorkerHeartbeat } from '../models/WorkerHeartbeat.js';

export const PERIOD_MS = {
  '24h': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
  '30d': 30 * 24 * 60 * 60 * 1000,
};

export function resolvePeriod(periodParam) {
  const key = PERIOD_MS[periodParam] ? periodParam : '24h';
  const now = new Date();
  const start = new Date(now.getTime() - PERIOD_MS[key]);
  return { period: key, start, end: now };
}

export function computePercentile(sortedValues, percentile) {
  if (!sortedValues || sortedValues.length === 0) return null;
  const idx = Math.ceil((percentile / 100) * sortedValues.length) - 1;
  const clamped = Math.max(0, Math.min(sortedValues.length - 1, idx));
  return Math.round(sortedValues[clamped]);
}

async function aggregateCheckStats({ ownerId, serviceId, start, end }) {
  const match = {
    owner: new mongoose.Types.ObjectId(ownerId),
    checkedAt: { $gte: start, $lte: end },
  };
  if (serviceId) {
    match.service = new mongoose.Types.ObjectId(serviceId);
  }

  const [summary] = await CheckResult.aggregate([
    { $match: match },
    { $sort: { responseTimeMs: 1 } },
    {
      $group: {
        _id: null,
        totalChecks: { $sum: 1 },
        successfulChecks: {
          $sum: { $cond: [{ $eq: ['$outcome', 'success'] }, 1, 0] },
        },
        failedChecks: {
          $sum: { $cond: [{ $ne: ['$outcome', 'success'] }, 1, 0] },
        },
        avgResponseTimeMs: { $avg: '$responseTimeMs' },
        minResponseTimeMs: { $min: '$responseTimeMs' },
        maxResponseTimeMs: { $max: '$responseTimeMs' },
        sortedLatencies: { $push: '$responseTimeMs' },
        lastCheckedAt: { $max: '$checkedAt' },
        lastSuccessfulCheckAt: {
          $max: { $cond: [{ $eq: ['$outcome', 'success'] }, '$checkedAt', null] },
        },
      },
    },
  ]);

  if (!summary || summary.totalChecks === 0) {
    return {
      totalChecks: 0,
      successfulChecks: 0,
      failedChecks: 0,
      checkBasedUptimePercent: null,
      avgResponseTimeMs: null,
      minResponseTimeMs: null,
      maxResponseTimeMs: null,
      p95ResponseTimeMs: null,
      lastCheckedAt: null,
      lastSuccessfulCheckAt: null,
    };
  }

  return {
    totalChecks: summary.totalChecks,
    successfulChecks: summary.successfulChecks,
    failedChecks: summary.failedChecks,
    checkBasedUptimePercent: Number(
      ((summary.successfulChecks / summary.totalChecks) * 100).toFixed(2)
    ),
    avgResponseTimeMs: Math.round(summary.avgResponseTimeMs),
    minResponseTimeMs: Math.round(summary.minResponseTimeMs),
    maxResponseTimeMs: Math.round(summary.maxResponseTimeMs),
    p95ResponseTimeMs: computePercentile(summary.sortedLatencies, 95),
    lastCheckedAt: summary.lastCheckedAt,
    lastSuccessfulCheckAt: summary.lastSuccessfulCheckAt,
  };
}

async function aggregateIncidentStats({ ownerId, serviceId, start, end }) {
  const match = {
    owner: new mongoose.Types.ObjectId(ownerId),
    detectedAt: { $lte: end },
    $or: [{ resolvedAt: null }, { resolvedAt: { $gte: start } }],
  };
  if (serviceId) {
    match.service = new mongoose.Types.ObjectId(serviceId);
  }

  const incidents = await Incident.find(match).lean();

  let totalIncidents = 0;
  let activeIncidents = 0;
  let resolvedIncidents = 0;
  let totalDowntimeMs = 0;
  let resolveDurationSum = 0;
  let resolveCount = 0;
  let ackDurationSum = 0;
  let ackCount = 0;

  for (const inc of incidents) {
    totalIncidents += 1;
    if (inc.status === 'RESOLVED') {
      resolvedIncidents += 1;
    } else {
      activeIncidents += 1;
    }

    const overlapStart = Math.max(new Date(inc.detectedAt).getTime(), start.getTime());
    const overlapEnd = Math.min(
      inc.resolvedAt ? new Date(inc.resolvedAt).getTime() : end.getTime(),
      end.getTime()
    );
    if (overlapEnd > overlapStart) {
      totalDowntimeMs += overlapEnd - overlapStart;
    }

    if (inc.resolvedAt && new Date(inc.detectedAt) >= start) {
      resolveDurationSum += new Date(inc.resolvedAt).getTime() - new Date(inc.detectedAt).getTime();
      resolveCount += 1;
    }

    if (inc.acknowledgedAt && new Date(inc.detectedAt) >= start) {
      ackDurationSum += new Date(inc.acknowledgedAt).getTime() - new Date(inc.detectedAt).getTime();
      ackCount += 1;
    }
  }

  return {
    totalIncidents,
    activeIncidents,
    resolvedIncidents,
    totalDowntimeMs,
    mttrMs: resolveCount > 0 ? Math.round(resolveDurationSum / resolveCount) : null,
    mttaMs: ackCount > 0 ? Math.round(ackDurationSum / ackCount) : null,
  };
}

async function aggregateTimeSeries({ ownerId, serviceId, period, start, end }) {
  const match = {
    owner: new mongoose.Types.ObjectId(ownerId),
    checkedAt: { $gte: start, $lte: end },
  };
  if (serviceId) {
    match.service = new mongoose.Types.ObjectId(serviceId);
  }

  const dateFormat = period === '24h' ? '%Y-%m-%d %H:00' : '%Y-%m-%d';

  const buckets = await CheckResult.aggregate([
    { $match: match },
    {
      $group: {
        _id: {
          $dateToString: { format: dateFormat, date: '$checkedAt', timezone: 'UTC' },
        },
        totalChecks: { $sum: 1 },
        successfulChecks: {
          $sum: { $cond: [{ $eq: ['$outcome', 'success'] }, 1, 0] },
        },
        avgResponseTimeMs: { $avg: '$responseTimeMs' },
        maxResponseTimeMs: { $max: '$responseTimeMs' },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  return buckets.map((b) => ({
    bucket: b._id,
    totalChecks: b.totalChecks,
    successfulChecks: b.successfulChecks,
    uptimePercent: Number(((b.successfulChecks / b.totalChecks) * 100).toFixed(2)),
    avgResponseTimeMs: Math.round(b.avgResponseTimeMs),
    maxResponseTimeMs: Math.round(b.maxResponseTimeMs),
  }));
}

export async function getDashboardAnalytics(ownerId, periodParam = '24h') {
  const { period, start, end } = resolvePeriod(periodParam);

  const [services, checkStats, incidentStats, timeSeries, recentIncidents, recentChecks, heartbeat] =
    await Promise.all([
      Service.find({ owner: ownerId }).lean(),
      aggregateCheckStats({ ownerId, start, end }),
      aggregateIncidentStats({ ownerId, start, end }),
      aggregateTimeSeries({ ownerId, period, start, end }),
      Incident.find({ owner: ownerId })
        .populate('service', 'name url status')
        .sort({ detectedAt: -1 })
        .limit(5)
        .lean(),
      CheckResult.find({ owner: ownerId })
        .populate('service', 'name url')
        .sort({ checkedAt: -1 })
        .limit(10)
        .lean(),
      WorkerHeartbeat.findOne({ workerId: 'primary-worker' }).lean(),
    ]);

  const serviceCounts = {
    total: services.length,
    up: services.filter((s) => s.status === 'UP').length,
    degraded: services.filter((s) => s.status === 'DEGRADED').length,
    down: services.filter((s) => s.status === 'DOWN').length,
    paused: services.filter((s) => s.status === 'PAUSED').length,
  };

  const maxConsecutiveFailures = services.reduce(
    (max, s) => Math.max(max, s.consecutiveFailures || 0),
    0
  );

  const workerHeartbeat = heartbeat
    ? {
        ...heartbeat,
        isAlive: Date.now() - new Date(heartbeat.lastBeatAt).getTime() < 60_000,
      }
    : {
        workerId: 'primary-worker',
        status: 'STOPPED',
        lastBeatAt: null,
        isAlive: false,
        checksExecutedTotal: 0,
      };

  return {
    period,
    periodStart: start,
    periodEnd: end,
    serviceCounts,
    metrics: {
      ...checkStats,
      ...incidentStats,
      consecutiveFailureCount: maxConsecutiveFailures,
    },
    workerHeartbeat,
    timeSeries,
    recentIncidents,
    recentChecks,
  };
}

export async function getServiceAnalytics(ownerId, serviceId, periodParam = '24h') {
  const { period, start, end } = resolvePeriod(periodParam);

  const [service, checkStats, incidentStats, timeSeries] = await Promise.all([
    Service.findOne({ _id: serviceId, owner: ownerId }).lean(),
    aggregateCheckStats({ ownerId, serviceId, start, end }),
    aggregateIncidentStats({ ownerId, serviceId, start, end }),
    aggregateTimeSeries({ ownerId, serviceId, period, start, end }),
  ]);

  if (!service) return null;

  return {
    period,
    periodStart: start,
    periodEnd: end,
    metrics: {
      ...checkStats,
      ...incidentStats,
      consecutiveFailureCount: service.consecutiveFailures || 0,
      lastCheckedAt: service.lastCheckedAt || checkStats.lastCheckedAt,
      lastSuccessfulCheckAt: service.lastSuccessfulCheckAt || checkStats.lastSuccessfulCheckAt,
    },
    timeSeries,
  };
}
