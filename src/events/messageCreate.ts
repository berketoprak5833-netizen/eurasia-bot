import { Events } from 'discord.js';

import type { EventDefinition } from '../types/event.js';

export const messageCreateEvent: EventDefinition<Events.MessageCreate> = {
  name: Events.MessageCreate,
  async execute(context, message) {
    await Promise.all([
      context.services.antiRaid.inspectMessage(message),
      context.services.ai.maybeReply(message),
    ]);
  },
};
