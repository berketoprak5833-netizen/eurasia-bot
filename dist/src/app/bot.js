import { Client, Events, GatewayIntentBits, Partials } from 'discord.js';
import { commands } from '../commands/index.js';
import { events } from '../events/index.js';
import { CooldownManager } from '../security/cooldowns.js';
import { createIncidentId, describeUnknownError } from '../utils/errors.js';
import { CommandRegistry } from './commandRegistry.js';
import { EventRegistry } from './eventRegistry.js';
import { createInteractionRouter } from './interactionRouter.js';
export function createBot(dependencies) {
    const client = new Client({
        intents: [
            GatewayIntentBits.Guilds,
            GatewayIntentBits.GuildMembers,
            GatewayIntentBits.GuildMessages,
            GatewayIntentBits.GuildModeration,
            GatewayIntentBits.MessageContent,
        ],
        partials: [Partials.GuildMember, Partials.Message, Partials.Channel],
    });
    const context = {
        client,
        config: dependencies.config,
        logger: dependencies.logger,
        prisma: dependencies.prisma,
        redis: dependencies.redis,
        services: dependencies.services,
    };
    const commandRegistry = new CommandRegistry();
    const eventRegistry = new EventRegistry();
    const cooldowns = new CooldownManager();
    commandRegistry.registerAll(commands);
    eventRegistry.registerAll(events);
    const interactionRouter = createInteractionRouter(commandRegistry, context, cooldowns);
    client.on(Events.InteractionCreate, (interaction) => {
        void interactionRouter(interaction).catch((error) => {
            const incidentId = createIncidentId('router');
            dependencies.logger.error({
                err: error,
                ...describeUnknownError(error),
                incidentId,
                interactionId: interaction.id,
            }, 'Interaction router crashed');
        });
    });
    eventRegistry.bind(client, context);
    return {
        client,
        async start() {
            dependencies.services.announcements.startScheduler(client);
            dependencies.services.economy.startScheduler();
            await client.login(dependencies.config.discord.token);
            dependencies.logger.info({ commands: commandRegistry.all().length }, 'Discord bot process started');
        },
        async stop() {
            dependencies.services.announcements.stopScheduler();
            dependencies.services.economy.stopScheduler();
            await client.destroy();
            dependencies.logger.info('Discord bot process stopped');
        },
    };
}
//# sourceMappingURL=bot.js.map