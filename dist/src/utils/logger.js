import pino from 'pino';
export function createLogger(config) {
    return pino({
        level: config.logLevel,
        serializers: {
            err: pino.stdSerializers.err,
            error: pino.stdSerializers.err,
        },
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
//# sourceMappingURL=logger.js.map