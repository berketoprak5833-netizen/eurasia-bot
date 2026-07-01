import { EmbedBuilder, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';

import { AuditAction, type AuditAction as AuditActionType } from '../generated/prisma/enums.js';
import type { CommandDefinition } from '../types/command.js';
import { replyEphemeral, replyPublic } from '../utils/responses.js';

const auditActionValues = new Set<string>(Object.values(AuditAction));

export const auditCommands: readonly CommandDefinition[] = [
  {
    category: 'audit',
    cooldownSeconds: 10,
    data: new SlashCommandBuilder()
      .setName('audit')
      .setDescription('Inspect recent platform audit events.')
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
      .addSubcommand((subcommand) =>
        subcommand
          .setName('recent')
          .setDescription('Show recent audit events for this server.')
          .addIntegerOption((option) =>
            option
              .setName('limit')
              .setDescription('Number of events to show.')
              .setMinValue(1)
              .setMaxValue(20)
              .setRequired(false),
          )
          .addStringOption((option) =>
            option
              .setName('action')
              .setDescription('Optional exact action, for example TICKET_CREATED.')
              .setMaxLength(60)
              .setRequired(false),
          )
          .addBooleanOption((option) =>
            option
              .setName('network')
              .setDescription('Global admins can search the whole network.')
              .setRequired(false),
          ),
      ),
    requiredDiscordPermissions: [PermissionFlagsBits.ManageGuild],
    requiredRole: 'COUNTRY_ADMIN',
    async execute(interaction, context) {
      if (!interaction.inCachedGuild()) {
        await replyEphemeral(interaction, 'Audit commands can only be used inside a server.');
        return;
      }

      const rawAction = interaction.options.getString('action')?.trim().toUpperCase();

      if (rawAction && !auditActionValues.has(rawAction)) {
        await replyEphemeral(
          interaction,
          `Unknown audit action. Example actions: ${Object.values(AuditAction)
            .slice(0, 6)
            .map((action) => `\`${action}\``)
            .join(', ')}`,
        );
        return;
      }

      const network = interaction.options.getBoolean('network') ?? false;

      if (
        network &&
        !(await context.services.roleSync.assertMemberRole(interaction.member, 'GLOBAL_ADMIN'))
      ) {
        await replyEphemeral(interaction, 'Only global admins can inspect network-wide audits.');
        return;
      }

      const events = await context.services.auditLogs.listRecent({
        ...(rawAction ? { action: rawAction as AuditActionType } : {}),
        ...(network ? {} : { guildId: interaction.guildId }),
        limit: interaction.options.getInteger('limit') ?? 10,
      });
      const embed = new EmbedBuilder()
        .setTitle(network ? 'Recent network audit events' : 'Recent server audit events')
        .setColor(0x2f80ed)
        .setDescription(
          events.length === 0
            ? 'No matching audit events found.'
            : events
                .map(
                  (event) =>
                    `**${event.action}** ${formatDiscordTime(event.createdAt)}\nActor: ${
                      event.actorDiscordId ? `<@${event.actorDiscordId}>` : 'system'
                    } | Target: ${
                      event.targetDiscordId ? `<@${event.targetDiscordId}>` : 'none'
                    } | Guild: \`${event.guildId ?? 'network'}\``,
                )
                .join('\n\n'),
        )
        .setTimestamp();

      await replyPublic(interaction, { embeds: [embed] });
    },
  },
];

function formatDiscordTime(date: Date): string {
  return `<t:${Math.floor(date.getTime() / 1000)}:R>`;
}
