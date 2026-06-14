import { Events } from 'discord.js';

import type { EventDefinition } from '../types/event.js';

export const guildCreateEvent: EventDefinition<Events.GuildCreate> = {
  name: Events.GuildCreate,
  async execute(context, guild) {
    await context.services.analytics.registerGuild(guild, context.config.discord.mainGuildId);
    context.logger.info({ guildId: guild.id, guildName: guild.name }, 'Joined Discord guild');
  },
};
