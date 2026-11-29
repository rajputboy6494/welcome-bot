const http = require('node:http');
const { loadConfig } = require('./config');
const { createClient } = require('./client');
const configStore = require('./services/configStore');
const { createLogger } = require('./utils/logger');

const logger = createLogger('main');

function startKeepaliveServer(port, client) {
  if (!port) return null;

  const server = http.createServer((req, res) => {
    if (req.url === '/' || req.url === '/health') {
      const payload = {
        status: 'ok',
        uptime: Math.floor(process.uptime()),
        guilds: client.guilds?.cache?.size ?? 0,
      };
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(payload));
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
  });

  server.listen(port, () => {
    logger.info(`Keepalive HTTP server listening on port ${port} (/ and /health)`);
  });

  return server;
}

async function main() {
  const appConfig = loadConfig();
  const client = createClient(appConfig);
  const server = startKeepaliveServer(appConfig.port, client);

  process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled promise rejection', reason);
  });

  process.on('uncaughtException', (err) => {
    logger.error('Uncaught exception', err);
  });

  let shuttingDown = false;
  async function shutdown(signal) {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info(`Received ${signal}. Shutting down gracefully...`);

    try {
      await configStore.flush();
    } catch (err) {
      logger.error('Failed to flush config store during shutdown', err);
    }

    if (server) {
      await new Promise((resolve) => server.close(() => resolve()));
    }

    try {
      client.destroy();
    } catch (err) {
      logger.debug(`Client destroy error: ${err.message}`);
    }

    process.exit(0);
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  await client.login(appConfig.token);
}

main().catch((err) => {
  logger.error('Fatal startup error', err);
  process.exit(1);
});
