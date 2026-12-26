import { attachEab } from '../eab.js';
import type { RedisClient } from '../database/redis.js';
import { createServer } from 'node:http';

import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { Client } from 'discord.js';

import type { AppConfig } from '../config/index.js';
import type { ServiceContainer } from '../services/index.js';
import type { Logger } from '../utils/logger.js';
import { attachDashboardRoutes } from '../dashboard/routes.js';
import { attachApiRoutes } from './routes.js';

export interface ApiServerDependencies {
  readonly redis: RedisClient;
  readonly client: Client;
  readonly config: AppConfig;
  readonly logger: Logger;
  readonly services: ServiceContainer;
}

export interface ApiServer {
  readonly app: Express;
  readonly name: 'api';
  start(): Promise<void>;
  stop(): Promise<void>;
}

export function createApiServer(dependencies: ApiServerDependencies): ApiServer {
  const app = express();
  const server = createServer(app);

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(
    cors({
      credentials: true,
      origin: dependencies.config.api.corsOrigin,
    }),
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false }));

  attachEab(app, dependencies.client, dependencies.redis);
  if (dependencies.config.dashboard.enabled) {
    attachApiRoutes(app, dependencies);
    attachDashboardRoutes(app, dependencies);
  }

  return {
    app,
    name: 'api',
    async start(): Promise<void> {
      await new Promise<void>((resolve) => {
        server.listen(dependencies.config.api.port, '0.0.0.0', resolve);
      });
      dependencies.logger.info(
        { port: dependencies.config.api.port },
        'API and dashboard server started',
      );
    },
    async stop(): Promise<void> {
      await new Promise<void>((resolve, reject) => {
        server.close((error?: Error) => {
          if (error) {
            reject(error);
            return;
          }

          resolve();
        });
      });
    },
  };
}
