import { Events } from 'discord.js';

import type { EventDefinition } from '../types/event.js';

export const readyEvent: EventDefinition<Events.ClientReady> = {
  name: Events.ClientReady,
  once: true,
  async execute(context, client) {
    context.logger.info(
      { guilds: client.guilds.cache.size, user: client.user.tag },
      'Discord client ready',
    );

    for (const guild of client.guilds.cache.values()) {
      await context.services.analytics.registerGuild(guild, context.config.discord.mainGuildId);
      await context.services.analytics.captureSnapshot(guild).catch(() => undefined);
    }
  },
};
