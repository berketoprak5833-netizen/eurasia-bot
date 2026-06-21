import { randomUUID } from 'node:crypto';

import type { Express, Request, Response } from 'express';

import { requireDashboardSession } from '../middleware/dashboardAuth.js';
import { signValue, verifySignedValue } from '../security/signedCookie.js';
import type { ApiServerDependencies } from '../api/server.js';
import { escapeHtml, renderLayout, renderTable } from './html.js';

export function attachDashboardRoutes(app: Express, dependencies: ApiServerDependencies): void {
  const sessionSecret = getDashboardSessionSecret(dependencies.config);

  app.get('/', (_request: Request, response: Response) => {
    response.redirect('/dashboard');
  });

  app.get('/auth/discord', (_request: Request, response: Response) => {
    const state = randomUUID();
    response.cookie('discord_oauth_state', signValue(state, sessionSecret), {
      httpOnly: true,
      maxAge: 10 * 60_000,
      sameSite: 'lax',
      secure: dependencies.config.env === 'production',
    });
    response.redirect(dependencies.services.auth.getAuthorizationUrl(state));
  });

  app.get('/auth/discord/callback', async (request: Request, response: Response) => {
    const code = typeof request.query.code === 'string' ? request.query.code : undefined;
    const state = typeof request.query.state === 'string' ? request.query.state : undefined;
    const expectedState = verifySignedValue(
      request.cookies?.discord_oauth_state as string | undefined,
      sessionSecret,
    );

    if (!code || !state || state !== expectedState) {
      response.status(400).send('Invalid OAuth callback.');
      return;
    }

    const sessionId = await dependencies.services.auth.createSessionFromCode({
      code,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'],
    });

    response.clearCookie('discord_oauth_state');
    response.cookie('dashboard_session', signValue(sessionId, sessionSecret), {
      httpOnly: true,
      maxAge: 86_400_000,
      sameSite: 'lax',
      secure: dependencies.config.env === 'production',
    });
    response.redirect('/dashboard');
  });

  app.get('/logout', async (request: Request, response: Response) => {
    const sessionId = verifySignedValue(
      request.cookies?.dashboard_session as string | undefined,
      sessionSecret,
    );

    if (sessionId) {
      await dependencies.services.auth.destroySession(sessionId);
    }

    response.clearCookie('dashboard_session');
    response.redirect('/auth/discord');
  });

  const requireSession = requireDashboardSession(dependencies.services.auth, dependencies.config);

  app.get('/dashboard', requireSession, async (request: Request, response: Response) => {
    const stats = await dependencies.services.analytics.getNetworkStats(dependencies.client);
    response.send(
      renderLayout({
        body: `<section class="grid">
          <div class="metric"><span>Guilds</span><strong>${stats.guilds}</strong></div>
          <div class="metric"><span>Approx. members</span><strong>${stats.membersApproximate}</strong></div>
          <div class="metric"><span>Active global bans</span><strong>${stats.activeGlobalBans}</strong></div>
          <div class="metric"><span>Open tickets</span><strong>${stats.openTickets}</strong></div>
        </section>`,
        session: request.dashboardSession,
        title: 'Overview',
      }),
    );
  });

  app.get('/dashboard/bans', requireSession, async (request: Request, response: Response) => {
    const bans = await dependencies.services.moderation.listActiveBans();
    response.send(
      renderLayout({
        body: renderTable(
          ['Target', 'Moderator', 'Source guild', 'Reason', 'Created'],
          bans.map((ban) => [
            ban.targetDiscordId,
            ban.moderatorDiscordId,
            ban.sourceGuildId ?? '',
            ban.reason,
            ban.createdAt.toISOString(),
          ]),
        ),
        session: request.dashboardSession,
        title: 'Global Bans',
      }),
    );
  });

  app.get('/dashboard/tickets', requireSession, async (request: Request, response: Response) => {
    const tickets = await dependencies.services.tickets.listOpenTickets();
    response.send(
      renderLayout({
        body: renderTable(
          ['Subject', 'Creator', 'Guild', 'Status', 'Created'],
          tickets.map((ticket) => [
            ticket.subject,
            ticket.creatorDiscordId,
            ticket.guildId,
            ticket.status,
            ticket.createdAt.toISOString(),
          ]),
        ),
        session: request.dashboardSession,
        title: 'Tickets',
      }),
    );
  });

  app.get('/dashboard/analytics', requireSession, async (request: Request, response: Response) => {
    const stats = await dependencies.services.analytics.getCountryStats();
    response.send(
      renderLayout({
        body: `<section class="grid">
          <div class="metric"><span>Tracked country servers</span><strong>${stats.servers}</strong></div>
          <div class="metric"><span>Tracked members</span><strong>${stats.members}</strong></div>
          <div class="metric"><span>Joins 7d</span><strong>${stats.joins7d}</strong></div>
          <div class="metric"><span>Leaves 7d</span><strong>${stats.leaves7d}</strong></div>
        </section>`,
        session: request.dashboardSession,
        title: 'Analytics',
      }),
    );
  });

  app.get(
    '/dashboard/announcements',
    requireSession,
    async (request: Request, response: Response) => {
      const announcements = await dependencies.services.announcements.listRecent();
      response.send(
        renderLayout({
          body: renderTable(
            ['Title', 'Scope', 'Status', 'Scheduled', 'Sent'],
            announcements.map((announcement) => [
              escapeHtml(announcement.title),
              announcement.scope,
              announcement.status,
              announcement.scheduledFor?.toISOString() ?? '',
              announcement.sentAt?.toISOString() ?? '',
            ]),
          ),
          session: request.dashboardSession,
          title: 'Announcements',
        }),
      );
    },
  );
}

function getDashboardSessionSecret(config: ApiServerDependencies['config']): string {
  if (!config.security.dashboardSessionSecret) {
    throw new Error('Dashboard session secret is not configured.');
  }

  return config.security.dashboardSessionSecret;
}
