import { Router } from 'express';
import {
  createService,
  deleteService,
  getService,
  getServiceChecks,
  listServices,
  toggleServiceMonitoring,
  updateService,
} from '../controllers/serviceController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

router.route('/').get(listServices).post(createService);
router.route('/:id').get(getService).put(updateService).patch(updateService).delete(deleteService);
router.patch('/:id/toggle', toggleServiceMonitoring);
router.get('/:id/checks', getServiceChecks);

export default router;
