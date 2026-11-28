import path from 'node:path';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import { env } from './config/env';
import { logger } from './lib/logger';
import { prisma } from './lib/prisma';
import { errorHandler, notFoundHandler } from './middleware/error';
import { globalLimit } from './middleware/limits';
import { adminRouter } from './modules/admin';
import { alertsRouter } from './modules/alerts';
import { analyticsRouter } from './modules/analytics';
import { authRouter } from './modules/auth';
import { branchesRouter } from './modules/branches';
import { catalogRouter } from './modules/catalog';
import { chatRouter } from './modules/chat.routes';
import { listingsRouter } from './modules/listings';
import { mediaRouter } from './modules/media';
import { merchantsRouter } from './modules/merchants';
import { productsRouter } from './modules/products';
import { promotionsRouter } from './modules/promotions';
import { ratesRouter } from './modules/rates';
import { reportsRouter } from './modules/reports';
import { trustRouter } from './modules/trust';
import { usersRouter } from './modules/users';

export function createApp() {
  const app = express();
  app.set('trust proxy', env.TRUST_PROXY);
  app.disable('x-powered-by');
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({ origin: env.corsOrigins, credentials: true, maxAge: 86400 }));
  app.use(cookieParser());
  app.use(
    pinoHttp({
      logger,
      // Log the path only: query strings can hold signed tokens and locations.
      serializers: { req: (r) => ({ method: r.method, url: String(r.url).split('?')[0] }) },
    }),
  );
  app.use(express.json({ limit: '200kb' }));

  app.get('/health', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: 'ok' });
    } catch {
      res.status(503).json({ status: 'database unavailable' });
    }
  });
  app.use('/uploads/public', express.static(path.join(env.uploadDir, 'public'), { maxAge: '30d', immutable: true, index: false }));

  const api = express.Router();
  api.use(globalLimit);
  api.use((req, res, next) => {
    if (
      req.method === 'GET' &&
      (req.path === '/categories' || req.path === '/exchange-rates/current' || req.path.startsWith('/trending/'))
    ) {
      res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    }
    next();
  });
  api.use(
    authRouter,
    usersRouter,
    mediaRouter,
    catalogRouter,
    productsRouter,
    merchantsRouter,
    branchesRouter,
    listingsRouter,
    ratesRouter,
    promotionsRouter,
    alertsRouter,
    trustRouter,
    reportsRouter,
    chatRouter,
    analyticsRouter,
    adminRouter,
  );
  app.use('/api/v1', api);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
