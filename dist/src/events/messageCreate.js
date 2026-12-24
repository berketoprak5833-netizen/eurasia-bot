import { Events } from 'discord.js';
export const messageCreateEvent = {
    name: Events.MessageCreate,
    async execute(context, message) {
        await Promise.all([
            context.services.antiRaid.inspectMessage(message),
            context.services.ai.maybeReply(message),
        ]);
    },
};
//# sourceMappingURL=messageCreate.js.map