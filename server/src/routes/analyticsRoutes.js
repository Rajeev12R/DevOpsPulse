import { Router } from 'express';
import { getDashboardOverview, getServiceMetrics } from '../controllers/analyticsController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

router.get('/dashboard', getDashboardOverview);
router.get('/services/:id', getServiceMetrics);

export default router;
