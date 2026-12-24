import { Events } from 'discord.js';
export const guildDeleteEvent = {
    name: Events.GuildDelete,
    async execute(context, guild) {
        if ('channels' in guild) {
            await context.services.logChannels.sendLog(guild, 'system', {
                color: 0xeb5757,
                description: `Bot left **${guild.name}**.`,
                fields: [{ name: 'Guild ID', value: guild.id, inline: true }],
                title: 'Bot left server',
            });
        }
        await context.prisma.server.updateMany({
            data: {
                isActive: false,
                leftAt: new Date(),
            },
            where: { guildId: guild.id },
        });
        context.logger.warn({ guildId: guild.id, guildName: guild.name }, 'Left Discord guild');
    },
};
//# sourceMappingURL=guildDelete.js.map