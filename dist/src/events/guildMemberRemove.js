import { Events } from 'discord.js';
export const guildMemberRemoveEvent = {
    name: Events.GuildMemberRemove,
    async execute(context, member) {
        await Promise.all([
            context.services.analytics.recordLeave(member),
            context.services.welcomes.sendGoodbye(member).catch(() => undefined),
            context.services.logChannels.sendLog(member.guild, 'members', {
                color: 0xeb5757,
                description: `<@${member.id}> left the server.`,
                fields: [{ name: 'User ID', value: member.id, inline: true }],
                title: 'Member left',
            }),
        ]);
    },
};
//# sourceMappingURL=guildMemberRemove.js.map