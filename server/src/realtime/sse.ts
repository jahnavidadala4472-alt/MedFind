import type { Response } from 'express';

interface SseClient {
  id: string;
  res: Response;
  pharmacyId?: string;
}

const clients = new Map<string, SseClient>();

export function addSseClient(id: string, res: Response, pharmacyId?: string): void {
  clients.set(id, { id, res, pharmacyId });
}

export function removeSseClient(id: string): void {
  clients.delete(id);
}

export function broadcastEvent(event: string, payload: unknown): void {
  const data = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of clients.values()) {
    try {
      client.res.write(data);
    } catch {
      clients.delete(client.id);
    }
  }
}
