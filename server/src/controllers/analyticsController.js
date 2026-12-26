import { getDashboardAnalytics, getServiceAnalytics } from '../services/metricsService.js';
import { AppError, asyncHandler, sendSuccess } from '../utils/errors.js';

export const getDashboardOverview = asyncHandler(async (req, res) => {
  const period = req.query.period ? String(req.query.period) : '24h';
  const overview = await getDashboardAnalytics(req.user._id, period);
  return sendSuccess(res, overview);
});

export const getServiceMetrics = asyncHandler(async (req, res) => {
  const period = req.query.period ? String(req.query.period) : '24h';
  const analytics = await getServiceAnalytics(req.user._id, req.params.id, period);
  if (!analytics) {
    throw new AppError('Service not found', 404, 'SERVICE_NOT_FOUND');
  }
  return sendSuccess(res, analytics);
});
