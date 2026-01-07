import express from 'express';
import pino from 'pino';
import { config } from './config.js';
import { OrderStore } from './store.js';
import { createRoutes } from './routes.js';

const logger = pino({
  level: config.logLevel,
  base: { service: 'merchant' },
  transport:
    process.env.NODE_ENV === 'production'
      ? undefined
      : {
          target: 'pino-pretty',
          options: { colorize: true },
        },
});

async function start() {
  const store = new OrderStore(config.ordersStorePath);
  await store.init();

  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.use(createRoutes(store, logger));

  app.listen(config.port, () => {
    logger.info({ state: 'ready', port: config.port }, 'Merchant listening');
  });
}

start().catch((error) => {
  logger.error({ state: 'error', message: error instanceof Error ? error.message : error });
  process.exit(1);
});
