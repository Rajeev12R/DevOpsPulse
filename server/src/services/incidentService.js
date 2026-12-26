import crypto from 'node:crypto';
import { Incident } from '../models/Incident.js';
import { Notification } from '../models/Notification.js';
import { AppError } from '../utils/errors.js';

function generateIncidentNumber() {
  const now = new Date();
  const datePart = now.toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `INC-${datePart}-${randPart}`;
}

export async function createIncidentIfNoneActive({ service, reason, outcome, statusCode }) {
  const existing = await Incident.findOne({
    service: service._id,
    status: { $in: ['OPEN', 'ACKNOWLEDGED'] },
  });

  if (existing) {
    return { incident: existing, created: false };
  }

  const now = new Date();
  const severity = outcome === 'timeout' ? 'HIGH' : 'CRITICAL';
  const rootCause =
    reason ||
    (statusCode ? `Health check returned HTTP ${statusCode}` : 'Service failed consecutive health checks');

  try {
    const incident = await Incident.create({
      incidentNumber: generateIncidentNumber(),
      service: service._id,
      owner: service.owner,
      title: `${service.name} is DOWN`,
      description: `Service "${service.name}" (${service.url}) crossed its failure threshold of ${service.failureThreshold} consecutive checks.`,
      severity,
      status: 'OPEN',
      detectedAt: now,
      rootCause,
      activityHistory: [
        {
          action: 'INCIDENT_CREATED',
          actor: 'monitor-worker',
          message: `Incident opened automatically after ${service.consecutiveFailures} consecutive failures. Cause: ${rootCause}`,
          timestamp: now,
        },
      ],
    });

    await Notification.create({
      owner: service.owner,
      type: 'INCIDENT_CREATED',
      title: `Incident ${incident.incidentNumber}: ${service.name} is DOWN`,
      message: rootCause,
      service: service._id,
      incident: incident._id,
    });

    return { incident, created: true };
  } catch (err) {
    // Partial unique index guarantees no duplicate active incidents even under concurrency
    if (err.code === 11000) {
      const concurrent = await Incident.findOne({
        service: service._id,
        status: { $in: ['OPEN', 'ACKNOWLEDGED'] },
      });
      return { incident: concurrent, created: false };
    }
    throw err;
  }
}

export async function autoResolveActiveIncident({ service, consecutiveSuccesses }) {
  const active = await Incident.findOne({
    service: service._id,
    status: { $in: ['OPEN', 'ACKNOWLEDGED'] },
  });

  if (!active) {
    return null;
  }

  const now = new Date();
  const resolutionNote = `Automatically resolved after ${consecutiveSuccesses} consecutive healthy checks.`;

  active.status = 'RESOLVED';
  active.resolvedAt = now;
  active.resolvedBy = 'worker_auto_recovery';
  active.resolutionNote = resolutionNote;
  active.activityHistory.push({
    action: 'INCIDENT_RESOLVED',
    actor: 'monitor-worker',
    message: resolutionNote,
    timestamp: now,
  });

  await active.save();

  await Notification.insertMany([
    {
      owner: service.owner,
      type: 'INCIDENT_RESOLVED',
      title: `Incident ${active.incidentNumber} Resolved`,
      message: `${service.name} recovered (${resolutionNote})`,
      service: service._id,
      incident: active._id,
    },
    {
      owner: service.owner,
      type: 'SERVICE_RECOVERED',
      title: `${service.name} is back UP`,
      message: `Service passed ${consecutiveSuccesses} consecutive health checks.`,
      service: service._id,
      incident: active._id,
    },
  ]);

  return active;
}

export async function acknowledgeIncident({ incidentId, userId, actorEmail, note = '' }) {
  const incident = await Incident.findOne({ _id: incidentId, owner: userId }).populate('service', 'name url');
  if (!incident) {
    throw new AppError('Incident not found', 404, 'INCIDENT_NOT_FOUND');
  }

  if (incident.status !== 'OPEN') {
    throw new AppError(
      `Only OPEN incidents can be acknowledged (current status: ${incident.status})`,
      400,
      'INVALID_INCIDENT_TRANSITION'
    );
  }

  const now = new Date();
  incident.status = 'ACKNOWLEDGED';
  incident.acknowledgedAt = now;
  incident.activityHistory.push({
    action: 'INCIDENT_ACKNOWLEDGED',
    actor: actorEmail || 'user',
    message: note ? `Incident acknowledged: ${note}` : 'Incident acknowledged by operator.',
    timestamp: now,
  });

  await incident.save();

  await Notification.create({
    owner: userId,
    type: 'INCIDENT_ACKNOWLEDGED',
    title: `Incident ${incident.incidentNumber} Acknowledged`,
    message: `${incident.service?.name || 'Service'} incident acknowledged.`,
    service: incident.service?._id || incident.service,
    incident: incident._id,
  });

  return incident;
}

export async function resolveIncidentManually({ incidentId, userId, actorEmail, resolutionNote = '' }) {
  const incident = await Incident.findOne({ _id: incidentId, owner: userId }).populate('service', 'name url');
  if (!incident) {
    throw new AppError('Incident not found', 404, 'INCIDENT_NOT_FOUND');
  }

  if (incident.status === 'RESOLVED') {
    throw new AppError('Incident is already resolved', 400, 'INVALID_INCIDENT_TRANSITION');
  }

  const now = new Date();
  const note = resolutionNote.trim() || 'Manually resolved by operator.';
  incident.status = 'RESOLVED';
  incident.resolvedAt = now;
  incident.resolvedBy = 'user_manual';
  incident.resolutionNote = note;
  incident.activityHistory.push({
    action: 'INCIDENT_RESOLVED',
    actor: actorEmail || 'user',
    message: note,
    timestamp: now,
  });

  await incident.save();

  await Notification.create({
    owner: userId,
    type: 'INCIDENT_RESOLVED',
    title: `Incident ${incident.incidentNumber} Resolved`,
    message: `${incident.service?.name || 'Service'} incident marked as resolved.`,
    service: incident.service?._id || incident.service,
    incident: incident._id,
  });

  return incident;
}
