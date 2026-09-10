import express from 'express';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { getMachineStatus } from './services/machines.js';

export function createApp({ getStatus = getMachineStatus } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.get('/api/status', async (_req, res) => {
    try {
      res.json(await getStatus());
    } catch (error) {
      console.error('Machine status request failed:', error.message);
      res.status(503).json({ error: 'Unable to load machine status.' });
    }
  });
  app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found.' }));

  // After npm run build, Express can also serve the compiled React app.
  const clientDist = fileURLToPath(new URL('../../client/dist/', import.meta.url));
  if (existsSync(clientDist)) app.use(express.static(clientDist));
  app.use((_req, res) => res.status(404).json({ error: 'Not found.' }));
  return app;
}
