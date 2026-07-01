import { Events } from 'discord.js';

import type { EventDefinition } from '../types/event.js';

export const guildMemberAddEvent: EventDefinition<Events.GuildMemberAdd> = {
  name: Events.GuildMemberAdd,
  async execute(context, member) {
    await Promise.all([
      context.services.analytics.recordJoin(member),
      context.services.antiRaid.inspectJoin(member),
      context.services.welcomes.sendWelcome(member).catch(() => undefined),
      context.services.logChannels.sendLog(member.guild, 'members', {
        color: 0x27ae60,
        description: `<@${member.id}> joined the server.`,
        fields: [
          { name: 'User', value: `${member.user.tag} (${member.id})`, inline: false },
          {
            name: 'Account created',
            value: `<t:${Math.floor(member.user.createdAt.getTime() / 1000)}:R>`,
            inline: true,
          },
        ],
        title: 'Member joined',
      }),
    ]);
  },
};
