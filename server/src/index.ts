import { createServer } from 'node:http';
import { env } from './config/env';
import { createApp } from './app';
import { startJobs } from './jobs';
import { logger } from './lib/logger';
import { prisma } from './lib/prisma';
import { attachSocket } from './realtime/socket';

async function main() {
  await prisma.$connect();
  const server = createServer(createApp());
  const io = attachSocket(server);
  const stopJobs = startJobs();
  server.listen(env.PORT, () => logger.info(`API listening on port ${env.PORT}`));

  let closing = false;
  const shutdown = () => {
    if (closing) return;
    closing = true;
    stopJobs();
    // Closing socket.io also closes the HTTP server.
    io.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  logger.error({ err }, 'failed to start');
  process.exit(1);
});
