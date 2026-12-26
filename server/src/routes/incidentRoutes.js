import { Router } from 'express';
import {
  acknowledgeIncidentHandler,
  getIncident,
  listIncidents,
  resolveIncidentHandler,
} from '../controllers/incidentController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

router.get('/', listIncidents);
router.get('/:id', getIncident);
router.patch('/:id/acknowledge', acknowledgeIncidentHandler);
router.patch('/:id/resolve', resolveIncidentHandler);

export default router;
