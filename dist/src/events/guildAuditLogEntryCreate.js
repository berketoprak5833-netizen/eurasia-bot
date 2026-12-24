import { Events } from 'discord.js';
export const guildAuditLogEntryCreateEvent = {
    name: Events.GuildAuditLogEntryCreate,
    async execute(context, auditLogEntry, guild) {
        await context.services.antiNuke.inspectAuditLog(auditLogEntry, guild);
    },
};
//# sourceMappingURL=guildAuditLogEntryCreate.js.map