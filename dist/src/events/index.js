import { guildAuditLogEntryCreateEvent } from './guildAuditLogEntryCreate.js';
import { guildCreateEvent } from './guildCreate.js';
import { guildDeleteEvent } from './guildDelete.js';
import { guildMemberAddEvent } from './guildMemberAdd.js';
import { guildMemberRemoveEvent } from './guildMemberRemove.js';
import { messageCreateEvent } from './messageCreate.js';
import { readyEvent } from './ready.js';
export const events = [
    readyEvent,
    guildCreateEvent,
    guildDeleteEvent,
    guildMemberAddEvent,
    guildMemberRemoveEvent,
    messageCreateEvent,
    guildAuditLogEntryCreateEvent,
];
//# sourceMappingURL=index.js.map