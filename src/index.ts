import http from 'http';
import mongoose from 'mongoose';
import { TicketClient } from './client';
import { env } from './config';
import { registerEvents } from './events';
import { registerInteractions } from './interactions';
import { logger } from './utils';

async function main(): Promise<void> {
  // ─── MongoDB ──────────────────────────────────────────────
  try {
    await mongoose.connect(env.MONGO_URI);
    logger.info('Connected to MongoDB');
  } catch (err) {
    logger.error('MongoDB connection failed', { error: String(err) });
    process.exit(1);
  }

  // ─── Client Setup ─────────────────────────────────────────
  const client = new TicketClient();

  registerInteractions(client);
  registerEvents(client);

  // ─── Login ────────────────────────────────────────────────
  await client.login(env.DISCORD_TOKEN);
}

// ─── Top-level error handlers ───────────────────────────────
// These catch anything that slips through — a last resort, not a strategy
process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled rejection', { reason: String(reason) });
});

process.on('uncaughtException', (err) => {
  logger.error('Uncaught exception — shutting down', { error: err.message });
  process.exit(1);
});

main().catch((err) => {
  logger.error('Fatal error during startup', { error: String(err) });
  process.exit(1);
});

// ─── Dummy HTTP Server ──────────────────────────────────────
const PORT = process.env.PORT || 3000;
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end(`Bot is running live! Path: ${req.url}`);
});

server.listen(PORT, () => {
  console.log(`[INFO] Dummy server listening on port ${PORT}`);
});
