import type { NextFunction, Request, Response } from 'express';

import type { AppConfig } from '../config/index.js';
import type { AuthService, DashboardSession } from '../services/authService.js';
import { verifySignedValue } from '../security/signedCookie.js';

declare module 'express-serve-static-core' {
  interface Request {
    dashboardSession?: DashboardSession;
  }
}

export function requireDashboardSession(auth: AuthService, config: AppConfig) {
  return async (request: Request, response: Response, next: NextFunction): Promise<void> => {
    const sessionId = verifySignedValue(
      request.cookies?.dashboard_session as string | undefined,
      getDashboardSessionSecret(config),
    );
    const session = await auth.getSession(sessionId);

    if (!session) {
      if (request.path.startsWith('/api')) {
        response.status(401).json({ error: 'Authentication required' });
        return;
      }

      response.redirect('/auth/discord');
      return;
    }

    request.dashboardSession = session;
    next();
  };
}

function getDashboardSessionSecret(config: AppConfig): string {
  if (!config.security.dashboardSessionSecret) {
    throw new Error('Dashboard session secret is not configured.');
  }

  return config.security.dashboardSessionSecret;
}
