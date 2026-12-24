import { Events } from 'discord.js';
export const readyEvent = {
    name: Events.ClientReady,
    once: true,
    async execute(context, client) {
        context.logger.info({ guilds: client.guilds.cache.size, user: client.user.tag }, 'Discord client ready');
        for (const guild of client.guilds.cache.values()) {
            await context.services.analytics.registerGuild(guild, context.config.discord.mainGuildId);
            await context.services.analytics.captureSnapshot(guild).catch(() => undefined);
        }
    },
};
//# sourceMappingURL=ready.js.map