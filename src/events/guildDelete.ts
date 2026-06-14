import { Events } from 'discord.js';

import type { EventDefinition } from '../types/event.js';

export const guildDeleteEvent: EventDefinition<Events.GuildDelete> = {
  name: Events.GuildDelete,
  async execute(context, guild) {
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
