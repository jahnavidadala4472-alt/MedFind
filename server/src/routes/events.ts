import crypto from 'node:crypto';
import { Router } from 'express';
import { addSseClient, removeSseClient } from '../realtime/sse.js';

export const eventsRouter = Router();

eventsRouter.get('/', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const clientId = crypto.randomUUID();
  const pharmacyId = req.query.pharmacy_id ? String(req.query.pharmacy_id) : undefined;
  addSseClient(clientId, res, pharmacyId);

  res.write(`event: connected\ndata: ${JSON.stringify({ clientId })}\n\n`);

  const keepAlive = setInterval(() => {
    try {
      res.write(`: ping ${Date.now()}\n\n`);
    } catch {
      clearInterval(keepAlive);
      removeSseClient(clientId);
    }
  }, 20_000);

  req.on('close', () => {
    clearInterval(keepAlive);
    removeSseClient(clientId);
  });
});
