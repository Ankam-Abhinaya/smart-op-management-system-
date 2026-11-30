import type { Response } from 'express';

const clients = new Set<Response>();

export function addSseClient(res: Response): void {
  clients.add(res);
  res.on('close', () => {
    clients.delete(res);
  });
}

export function broadcastQueueEvent(event: {
  type: 'queue_updated' | 'notification_created' | 'catalog_updated';
  doctorId?: number;
  appointmentDate?: string;
}): void {
  const payload = `data: ${JSON.stringify({ ...event, timestamp: Date.now() })}\n\n`;
  for (const client of clients) {
    try {
      client.write(payload);
    } catch {
      clients.delete(client);
    }
  }
}
