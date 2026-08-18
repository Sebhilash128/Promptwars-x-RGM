import { createServer } from './server.js';

const PORT = process.env.PORT || 3001;
const app = createServer();

app.listen(PORT, () => {
  console.log(`[Stage 1 Backend] Server listening on http://localhost:${PORT}`);
});
