import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env, validateEnv } from './config/env.js';

async function startServer() {
  validateEnv();
  await connectDatabase();
  console.log('[API] Connected to MongoDB.');

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`[API] DevOpsPulse server listening on port ${env.port} (${env.nodeEnv})`);
  });

  const shutdown = async (signal) => {
    console.log(`[API] Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('[API] Fatal startup error:', err);
  process.exit(1);
});
