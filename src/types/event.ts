import type { Awaitable, ClientEvents } from 'discord.js';

import type { BotContext } from './context.js';

export interface EventDefinition<EventName extends keyof ClientEvents = keyof ClientEvents> {
  readonly name: EventName;
  readonly once?: boolean;
  execute(context: BotContext, ...args: ClientEvents[EventName]): Awaitable<void>;
}
