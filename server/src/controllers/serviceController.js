import { CheckResult } from '../models/CheckResult.js';
import { Incident } from '../models/Incident.js';
import { Notification } from '../models/Notification.js';
import { Service } from '../models/Service.js';
import { AppError, asyncHandler, sendSuccess } from '../utils/errors.js';
import { validateServiceInput } from '../validators/serviceValidator.js';

export const listServices = asyncHandler(async (req, res) => {
  const { status, search } = req.query;
  const filter = { owner: req.user._id };

  if (status && status !== 'ALL') {
    filter.status = String(status).toUpperCase();
  }

  if (search && typeof search === 'string' && search.trim()) {
    const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { url: regex }, { description: regex }];
  }

  const services = await Service.find(filter).sort({ createdAt: -1 }).lean();
  return sendSuccess(res, { services });
});

export const createService = asyncHandler(async (req, res) => {
  const validated = await validateServiceInput(req.body);
  const isEnabled = validated.isEnabled !== undefined ? validated.isEnabled : true;

  const service = await Service.create({
    ...validated,
    owner: req.user._id,
    isEnabled,
    status: isEnabled ? 'UP' : 'PAUSED',
    nextCheckAt: new Date(),
  });

  return sendSuccess(res, { service }, 201);
});

export const getService = asyncHandler(async (req, res) => {
  const service = await Service.findOne({ _id: req.params.id, owner: req.user._id }).lean();
  if (!service) {
    throw new AppError('Service not found', 404, 'SERVICE_NOT_FOUND');
  }

  const activeIncident = await Incident.findOne({
    service: service._id,
    owner: req.user._id,
    status: { $in: ['OPEN', 'ACKNOWLEDGED'] },
  }).lean();

  return sendSuccess(res, { service, activeIncident });
});

export const updateService = asyncHandler(async (req, res) => {
  const service = await Service.findOne({ _id: req.params.id, owner: req.user._id });
  if (!service) {
    throw new AppError('Service not found', 404, 'SERVICE_NOT_FOUND');
  }

  const validated = await validateServiceInput(req.body, { isUpdate: true });
  Object.assign(service, validated);

  if (validated.isEnabled === false) {
    service.status = 'PAUSED';
    service.isChecking = false;
    service.lockExpiresAt = null;
  } else if (validated.isEnabled === true && service.status === 'PAUSED') {
    service.status = 'UP';
    service.nextCheckAt = new Date();
  }

  await service.save();
  return sendSuccess(res, { service });
});

export const toggleServiceMonitoring = asyncHandler(async (req, res) => {
  const service = await Service.findOne({ _id: req.params.id, owner: req.user._id });
  if (!service) {
    throw new AppError('Service not found', 404, 'SERVICE_NOT_FOUND');
  }

  service.isEnabled = !service.isEnabled;
  if (!service.isEnabled) {
    service.status = 'PAUSED';
    service.isChecking = false;
    service.lockExpiresAt = null;
  } else {
    service.status = service.consecutiveFailures >= service.failureThreshold ? 'DOWN' : 'UP';
    service.nextCheckAt = new Date();
  }

  await service.save();
  return sendSuccess(res, { service });
});

export const deleteService = asyncHandler(async (req, res) => {
  const service = await Service.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
  if (!service) {
    throw new AppError('Service not found', 404, 'SERVICE_NOT_FOUND');
  }

  // Clean up telemetry and notifications tied to this deleted service
  await Promise.all([
    CheckResult.deleteMany({ service: service._id, owner: req.user._id }),
    Incident.deleteMany({ service: service._id, owner: req.user._id }),
    Notification.deleteMany({ service: service._id, owner: req.user._id }),
  ]);

  return sendSuccess(res, { deletedId: service._id });
});

export const getServiceChecks = asyncHandler(async (req, res) => {
  const service = await Service.findOne({ _id: req.params.id, owner: req.user._id }).lean();
  if (!service) {
    throw new AppError('Service not found', 404, 'SERVICE_NOT_FOUND');
  }

  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const skip = (page - 1) * limit;

  const filter = { service: service._id, owner: req.user._id };
  if (req.query.outcome && ['success', 'failure', 'timeout'].includes(String(req.query.outcome))) {
    filter.outcome = String(req.query.outcome);
  }

  const [checks, total] = await Promise.all([
    CheckResult.find(filter).sort({ checkedAt: -1 }).skip(skip).limit(limit).lean(),
    CheckResult.countDocuments(filter),
  ]);

  return sendSuccess(res, { checks }, 200, {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit) || 1,
  });
});
