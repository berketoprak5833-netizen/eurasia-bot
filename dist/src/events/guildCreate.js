import { Events } from 'discord.js';
export const guildCreateEvent = {
    name: Events.GuildCreate,
    async execute(context, guild) {
        await context.services.analytics.registerGuild(guild, context.config.discord.mainGuildId);
        context.logger.info({ guildId: guild.id, guildName: guild.name }, 'Joined Discord guild');
        await context.services.logChannels.sendLog(guild, 'system', {
            color: 0x27ae60,
            description: `Bot joined **${guild.name}**.`,
            fields: [
                { name: 'Guild ID', value: guild.id, inline: true },
                { name: 'Members', value: String(guild.memberCount), inline: true },
            ],
            title: 'Bot joined server',
        });
    },
};
//# sourceMappingURL=guildCreate.js.map