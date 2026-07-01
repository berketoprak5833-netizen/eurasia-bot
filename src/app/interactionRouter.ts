import type { Interaction } from 'discord.js';

import type { CooldownManager } from '../security/cooldowns.js';
import type { BotContext } from '../types/context.js';
import { createIncidentId, describeUnknownError } from '../utils/errors.js';
import { replyEphemeral } from '../utils/responses.js';
import { validateCommandAccess } from '../middleware/commandGuard.js';
import type { CommandRegistry } from './commandRegistry.js';
import { handleButtonInteraction, handleModalSubmit } from './componentRouter.js';

export function createInteractionRouter(
  registry: CommandRegistry,
  context: BotContext,
  cooldowns: CooldownManager,
) {
  return async (interaction: Interaction): Promise<void> => {
    try {
      if (interaction.isButton()) {
        await handleButtonInteraction(interaction, context);
        return;
      }

      if (interaction.isModalSubmit()) {
        await handleModalSubmit(interaction, context);
        return;
      }

      if (!interaction.isChatInputCommand()) {
        return;
      }

      const command = registry.get(interaction.commandName);

      if (!command) {
        await replyEphemeral(interaction, 'This command is not registered on this shard.');
        return;
      }

      const denialReason = await validateCommandAccess({
        command,
        context,
        cooldowns,
        interaction,
      });

      if (denialReason) {
        await replyEphemeral(interaction, denialReason);
        return;
      }

      await context.services.auditLogs.record({
        action: 'COMMAND_EXECUTED',
        actorDiscordId: interaction.user.id,
        guildId: interaction.guildId ?? undefined,
        metadata: {
          category: command.category,
          command: interaction.commandName,
        },
      });

      await command.execute(interaction, context);
    } catch (error: unknown) {
      const incidentId = createIncidentId('cmd');

      context.logger.error(
        {
          err: error,
          ...describeUnknownError(error),
          commandName: interaction.isChatInputCommand() ? interaction.commandName : undefined,
          customId:
            interaction.isButton() || interaction.isModalSubmit()
              ? interaction.customId
              : undefined,
          guildId: interaction.guildId,
          incidentId,
          interactionId: interaction.id,
          userId: interaction.user.id,
        },
        'Interaction handling failed',
      );

      if (
        interaction.isChatInputCommand() ||
        interaction.isButton() ||
        interaction.isModalSubmit()
      ) {
        await replyEphemeral(
          interaction,
          `Something went wrong. Incident ID: \`${incidentId}\``,
        ).catch(() => undefined);
      }
    }
  };
}
