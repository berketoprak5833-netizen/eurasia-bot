import type { Client } from 'discord.js';

import type { BotContext } from '../types/context.js';
import type { EventDefinition } from '../types/event.js';
import { createIncidentId, describeUnknownError } from '../utils/errors.js';

export class EventRegistry {
  private readonly events: EventDefinition[] = [];

  public registerAll(events: readonly EventDefinition[]): void {
    this.events.push(...events);
  }

  public bind(client: Client, context: BotContext): void {
    for (const event of this.events) {
      const handler = (...args: unknown[]): void => {
        void Promise.resolve(event.execute(context, ...(args as never))).catch((error: unknown) => {
          const incidentId = createIncidentId('evt');

          context.logger.error(
            {
              err: error,
              ...describeUnknownError(error),
              event: event.name,
              incidentId,
            },
            'Discord event handler failed',
          );
        });
      };

      if (event.once) {
        client.once(event.name, handler);
      } else {
        client.on(event.name, handler);
      }
    }
  }
}
