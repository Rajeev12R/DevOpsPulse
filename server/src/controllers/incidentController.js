import { INCIDENT_SEVERITIES, INCIDENT_STATUSES, Incident } from '../models/Incident.js';
import { acknowledgeIncident, resolveIncidentManually } from '../services/incidentService.js';
import { AppError, asyncHandler, sendSuccess } from '../utils/errors.js';

export const listIncidents = asyncHandler(async (req, res) => {
  const { status, severity, serviceId } = req.query;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const skip = (page - 1) * limit;

  const filter = { owner: req.user._id };

  if (status && status !== 'ALL') {
    const normalized = String(status).toUpperCase();
    if (INCIDENT_STATUSES.includes(normalized)) {
      filter.status = normalized;
    }
  }

  if (severity && severity !== 'ALL') {
    const normalized = String(severity).toUpperCase();
    if (INCIDENT_SEVERITIES.includes(normalized)) {
      filter.severity = normalized;
    }
  }

  if (serviceId) {
    filter.service = serviceId;
  }

  const [incidents, total] = await Promise.all([
    Incident.find(filter)
      .populate('service', 'name url status')
      .sort({ detectedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Incident.countDocuments(filter),
  ]);

  return sendSuccess(res, { incidents }, 200, {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit) || 1,
  });
});

export const getIncident = asyncHandler(async (req, res) => {
  const incident = await Incident.findOne({ _id: req.params.id, owner: req.user._id })
    .populate('service', 'name url method status intervalSeconds')
    .lean();

  if (!incident) {
    throw new AppError('Incident not found', 404, 'INCIDENT_NOT_FOUND');
  }

  return sendSuccess(res, { incident });
});

export const acknowledgeIncidentHandler = asyncHandler(async (req, res) => {
  const note = req.body?.note ? String(req.body.note).trim() : '';
  const incident = await acknowledgeIncident({
    incidentId: req.params.id,
    userId: req.user._id,
    actorEmail: req.user.email,
    note,
  });

  return sendSuccess(res, { incident });
});

export const resolveIncidentHandler = asyncHandler(async (req, res) => {
  const resolutionNote = req.body?.resolutionNote ? String(req.body.resolutionNote).trim() : '';
  const incident = await resolveIncidentManually({
    incidentId: req.params.id,
    userId: req.user._id,
    actorEmail: req.user.email,
    resolutionNote,
  });

  return sendSuccess(res, { incident });
});
