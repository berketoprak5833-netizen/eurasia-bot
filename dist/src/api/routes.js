import { requireDashboardSession } from '../middleware/dashboardAuth.js';
export function attachApiRoutes(app, dependencies) {
    app.get('/health', (_request, response) => {
        response.json({
            ok: true,
            service: 'discord-network-bot',
            timestamp: new Date().toISOString(),
        });
    });
    app.get('/api/bans', requireDashboardSession(dependencies.services.auth, dependencies.config), async (_request, response) => {
        response.json({ bans: await dependencies.services.moderation.listActiveBans() });
    });
    app.get('/api/tickets', requireDashboardSession(dependencies.services.auth, dependencies.config), async (_request, response) => {
        response.json({
            tickets: await dependencies.services.tickets.listOpenTickets(),
        });
    });
    app.get('/api/analytics/network', requireDashboardSession(dependencies.services.auth, dependencies.config), async (_request, response) => {
        response.json({
            stats: await dependencies.services.analytics.getNetworkStats(dependencies.client),
        });
    });
}
//# sourceMappingURL=routes.js.map