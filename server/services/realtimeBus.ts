import { Response } from 'express';

// Set of active SSE client connections
const clients = new Set<Response>();

export function registerRealtimeClient(res: Response) {
  // Setup SSE headers
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
  });

  res.write('data: {"type":"CONNECTED"}\n\n');
  clients.add(res);

  res.on('close', () => {
    clients.delete(res);
  });
}

/**
 * Broadcast an event to all connected realtime clients
 */
export function broadcastRealtimeEvent(event: {
  type: 'APPOINTMENT_BOOKED' | 'APPOINTMENT_CANCELLED' | 'APPOINTMENT_UPDATED' | 'CAMP_PUBLISHED' | 'CAMP_CANCELLED';
  payload?: any;
}) {
  const message = `data: ${JSON.stringify(event)}\n\n`;
  for (const client of clients) {
    try {
      client.write(message);
    } catch {
      clients.delete(client);
    }
  }
}
