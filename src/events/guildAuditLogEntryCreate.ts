import { Events } from 'discord.js';

import type { EventDefinition } from '../types/event.js';

export const guildAuditLogEntryCreateEvent: EventDefinition<Events.GuildAuditLogEntryCreate> = {
  name: Events.GuildAuditLogEntryCreate,
  async execute(context, auditLogEntry, guild) {
    await context.services.antiNuke.inspectAuditLog(auditLogEntry, guild);
  },
};
