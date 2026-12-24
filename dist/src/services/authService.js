import { randomUUID } from 'node:crypto';
export class AuthService {
    config;
    redis;
    auditLogs;
    constructor(config, redis, auditLogs) {
        this.config = config;
        this.redis = redis;
        this.auditLogs = auditLogs;
    }
    getAuthorizationUrl(state) {
        const dashboardConfig = this.requireDashboardConfig();
        const url = new URL('https://discord.com/oauth2/authorize');
        url.searchParams.set('client_id', dashboardConfig.clientId);
        url.searchParams.set('redirect_uri', dashboardConfig.redirectUri);
        url.searchParams.set('response_type', 'code');
        url.searchParams.set('scope', 'identify guilds');
        url.searchParams.set('state', state);
        return url.toString();
    }
    async createSessionFromCode(input) {
        const token = await this.exchangeCode(input.code);
        const user = await this.fetchUser(token.access_token);
        const sessionId = randomUUID();
        const session = {
            avatar: user.avatar
                ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png`
                : undefined,
            discordId: user.id,
            expiresAt: Date.now() + Math.min(token.expires_in, 86_400) * 1_000,
            username: user.global_name ?? user.username,
        };
        await this.redis.set(`dashboard:session:${sessionId}`, JSON.stringify(session), 'EX', 86_400);
        await this.auditLogs.record({
            action: 'DASHBOARD_LOGIN',
            actorDiscordId: user.id,
            ipAddress: input.ipAddress,
            userAgent: input.userAgent,
        });
        return sessionId;
    }
    async getSession(sessionId) {
        if (!sessionId) {
            return undefined;
        }
        const raw = await this.redis.get(`dashboard:session:${sessionId}`);
        if (!raw) {
            return undefined;
        }
        const session = JSON.parse(raw);
        if (session.expiresAt <= Date.now()) {
            await this.destroySession(sessionId);
            return undefined;
        }
        return session;
    }
    async destroySession(sessionId) {
        await this.redis.del(`dashboard:session:${sessionId}`);
    }
    async exchangeCode(code) {
        const dashboardConfig = this.requireDashboardConfig();
        const body = new URLSearchParams({
            client_id: dashboardConfig.clientId,
            client_secret: dashboardConfig.clientSecret,
            code,
            grant_type: 'authorization_code',
            redirect_uri: dashboardConfig.redirectUri,
        });
        const response = await fetch('https://discord.com/api/oauth2/token', {
            body,
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            method: 'POST',
        });
        if (!response.ok) {
            throw new Error(`Discord OAuth token exchange failed: ${response.status}`);
        }
        return (await response.json());
    }
    async fetchUser(accessToken) {
        const response = await fetch('https://discord.com/api/users/@me', {
            headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (!response.ok) {
            throw new Error(`Discord user lookup failed: ${response.status}`);
        }
        return (await response.json());
    }
    requireDashboardConfig() {
        const clientSecret = this.config.discord.oauthClientSecret;
        const redirectUri = this.config.discord.oauthRedirectUri;
        if (!clientSecret || !redirectUri) {
            throw new Error('Discord OAuth is not configured because the dashboard is disabled.');
        }
        return {
            clientId: this.config.discord.clientId,
            clientSecret,
            redirectUri,
        };
    }
}
//# sourceMappingURL=authService.js.map