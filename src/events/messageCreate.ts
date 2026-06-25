import { Events } from 'discord.js';

import type { EventDefinition } from '../types/event.js';

export const messageCreateEvent: EventDefinition<Events.MessageCreate> = {
  name: Events.MessageCreate,
  async execute(context, message) {
    await context.services.antiRaid.inspectMessage(message);
    await context.services.ai.maybeReply(message);
  },
};
