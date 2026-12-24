import { verifySignedValue } from '../security/signedCookie.js';
export function requireDashboardSession(auth, config) {
    return async (request, response, next) => {
        const sessionId = verifySignedValue(request.cookies?.dashboard_session, getDashboardSessionSecret(config));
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
function getDashboardSessionSecret(config) {
    if (!config.security.dashboardSessionSecret) {
        throw new Error('Dashboard session secret is not configured.');
    }
    return config.security.dashboardSessionSecret;
}
//# sourceMappingURL=dashboardAuth.js.map