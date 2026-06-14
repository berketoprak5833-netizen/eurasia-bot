import {
  type Channel,
  ChannelType,
  EmbedBuilder,
  type Guild,
  type GuildBasedChannel,
  type GuildTextBasedChannel,
  PermissionFlagsBits,
} from 'discord.js';

export function isGuildTextChannel(
  channel: Channel | GuildBasedChannel | null,
): channel is GuildTextBasedChannel {
  return (
    channel?.type === ChannelType.GuildText ||
    channel?.type === ChannelType.GuildAnnouncement ||
    channel?.type === ChannelType.PublicThread ||
    channel?.type === ChannelType.PrivateThread
  );
}

export function buildSystemEmbed(title: string, description: string): EmbedBuilder {
  return new EmbedBuilder()
    .setTitle(title)
    .setDescription(description)
    .setColor(0x2f80ed)
    .setTimestamp();
}

export async function lockTextChannels(guild: Guild, reason: string): Promise<number> {
  let locked = 0;
  const everyoneRole = guild.roles.everyone;

  for (const channel of guild.channels.cache.values()) {
    if (!('permissionOverwrites' in channel) || !isGuildTextChannel(channel)) {
      continue;
    }

    await channel.permissionOverwrites.edit(
      everyoneRole,
      {
        SendMessages: false,
        CreatePublicThreads: false,
        CreatePrivateThreads: false,
      },
      { reason },
    );
    locked += 1;
  }

  return locked;
}

export function canModerateGuild(guild: Guild): boolean {
  const member = guild.members.me;

  return Boolean(
    member?.permissions.has(PermissionFlagsBits.BanMembers) &&
    member.permissions.has(PermissionFlagsBits.ModerateMembers),
  );
}
