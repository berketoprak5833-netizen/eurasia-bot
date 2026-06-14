import type { Express, Request, Response } from 'express';

import type { ApiServerDependencies } from './server.js';
import { requireDashboardSession } from '../middleware/dashboardAuth.js';

export function attachApiRoutes(app: Express, dependencies: ApiServerDependencies): void {
  app.get('/health', (_request: Request, response: Response) => {
    response.json({
      ok: true,
      service: 'discord-network-bot',
      timestamp: new Date().toISOString(),
    });
  });

  app.get(
    '/api/bans',
    requireDashboardSession(dependencies.services.auth, dependencies.config),
    async (_request: Request, response: Response) => {
      response.json({ bans: await dependencies.services.moderation.listActiveBans() });
    },
  );

  app.get(
    '/api/tickets',
    requireDashboardSession(dependencies.services.auth, dependencies.config),
    async (_request: Request, response: Response) => {
      response.json({
        tickets: await dependencies.services.tickets.listOpenTickets(),
      });
    },
  );

  app.get(
    '/api/analytics/network',
    requireDashboardSession(dependencies.services.auth, dependencies.config),
    async (_request: Request, response: Response) => {
      response.json({
        stats: await dependencies.services.analytics.getNetworkStats(dependencies.client),
      });
    },
  );
}
