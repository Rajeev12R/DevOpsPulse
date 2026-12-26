import { Router } from 'express';

const router = Router();

// In-memory state for deterministic recovery simulation in tests/demos
let recoveryModeHealthy = false;

router.get('/healthy', (_req, res) => {
  res.status(200).json({ status: 'ok', service: 'deterministic-test-target' });
});

router.get('/fail-503', (_req, res) => {
  res.status(503).json({ status: 'unavailable', error: 'Simulated 503 Service Unavailable' });
});

router.get('/fail-500', (_req, res) => {
  res.status(500).json({ status: 'error', error: 'Simulated 500 Internal Server Error' });
});

router.get('/slow', async (req, res) => {
  const delayMs = Math.min(10000, Math.max(50, Number(req.query.delayMs) || 350));
  await new Promise((resolve) => setTimeout(resolve, delayMs));
  res.status(200).json({ status: 'ok', delayedMs: delayMs });
});

router.get('/timeout', async (req, res) => {
  const delayMs = Math.min(30000, Math.max(500, Number(req.query.delayMs) || 5000));
  await new Promise((resolve) => setTimeout(resolve, delayMs));
  if (!res.headersSent) {
    res.status(200).json({ status: 'ok', delayedMs: delayMs });
  }
});

router.get('/recovery', (_req, res) => {
  if (recoveryModeHealthy) {
    return res.status(200).json({ status: 'ok', mode: 'recovered' });
  }
  return res.status(503).json({ status: 'down', mode: 'failing' });
});

router.post('/recovery/state', (req, res) => {
  recoveryModeHealthy = Boolean(req.body?.healthy);
  res.status(200).json({ healthy: recoveryModeHealthy });
});

export default router;
