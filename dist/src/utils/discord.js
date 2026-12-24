import { ChannelType, EmbedBuilder, PermissionFlagsBits, } from 'discord.js';
export function isGuildTextChannel(channel) {
    return (channel?.type === ChannelType.GuildText ||
        channel?.type === ChannelType.GuildAnnouncement ||
        channel?.type === ChannelType.PublicThread ||
        channel?.type === ChannelType.PrivateThread);
}
export function buildSystemEmbed(title, description) {
    return new EmbedBuilder()
        .setTitle(title)
        .setDescription(description)
        .setColor(0x2f80ed)
        .setTimestamp();
}
export async function lockTextChannels(guild, reason) {
    let locked = 0;
    const everyoneRole = guild.roles.everyone;
    for (const channel of guild.channels.cache.values()) {
        if (!('permissionOverwrites' in channel) || !isGuildTextChannel(channel)) {
            continue;
        }
        await channel.permissionOverwrites.edit(everyoneRole, {
            SendMessages: false,
            CreatePublicThreads: false,
            CreatePrivateThreads: false,
        }, { reason });
        locked += 1;
    }
    return locked;
}
export function canModerateGuild(guild) {
    const member = guild.members.me;
    return Boolean(member?.permissions.has(PermissionFlagsBits.BanMembers) &&
        member.permissions.has(PermissionFlagsBits.ModerateMembers));
}
//# sourceMappingURL=discord.js.map