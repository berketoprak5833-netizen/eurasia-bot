import { Events } from 'discord.js';

import type { EventDefinition } from '../types/event.js';

export const guildMemberAddEvent: EventDefinition<Events.GuildMemberAdd> = {
  name: Events.GuildMemberAdd,
  async execute(context, member) {
    await Promise.all([
      context.services.analytics.recordJoin(member),
      context.services.antiRaid.inspectJoin(member),
      context.services.welcomes.sendWelcome(member).catch(() => undefined),
    ]);
  },
};
