import { createServer } from '../../backend/src/server.js';
import type { IncomingMessage, ServerResponse } from 'node:http';

const app = createServer();

export default function handler(req: IncomingMessage, res: ServerResponse) {
  return app(req, res);
}
