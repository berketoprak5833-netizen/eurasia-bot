import pino from 'pino';

import type { AppConfig } from '../config/index.js';

export type Logger = pino.Logger;

export function createLogger(config: Pick<AppConfig, 'env' | 'logLevel'>): Logger {
  return pino({
    level: config.logLevel,
    redact: {
      paths: [
        'discord.token',
        'discord.oauthClientSecret',
        'security.dashboardSessionSecret',
        'req.headers.authorization',
        'req.headers.cookie',
      ],
      remove: true,
    },
    ...(config.env === 'development'
      ? {
          transport: {
            target: 'pino-pretty',
            options: {
              colorize: true,
              singleLine: true,
            },
          },
        }
      : {}),
  });
}
