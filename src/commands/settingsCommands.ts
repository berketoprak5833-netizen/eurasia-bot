import { EmbedBuilder, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';

import type { CommandDefinition } from '../types/command.js';
import { replyEphemeral, replyPublic } from '../utils/responses.js';

export const settingsCommands: readonly CommandDefinition[] = [
  {
    category: 'settings',
    cooldownSeconds: 20,
    data: new SlashCommandBuilder()
      .setName('set')
      .setDescription('Configure server systems.')
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
      .addSubcommandGroup((group) =>
        group
          .setName('logs')
          .setDescription('Configure server logging.')
          .addSubcommand((subcommand) =>
            subcommand
              .setName('category')
              .setDescription('Create and save a full log-channel category.')
              .addStringOption((option) =>
                option
                  .setName('name')
                  .setDescription('Category name.')
                  .setMaxLength(80)
                  .setRequired(false),
              ),
          ),
      ),
    requiredDiscordPermissions: [PermissionFlagsBits.ManageGuild],
    requiredRole: 'COUNTRY_ADMIN',
    async execute(interaction, context) {
      if (!interaction.inCachedGuild()) {
        await replyEphemeral(interaction, 'Settings can only be changed inside a server.');
        return;
      }

      const group = interaction.options.getSubcommandGroup();
      const subcommand = interaction.options.getSubcommand();

      if (group === 'logs' && subcommand === 'category') {
        const result = await context.services.logChannels.setupCategory({
          actorDiscordId: interaction.user.id,
          guild: interaction.guild,
          ...(interaction.options.getString('name')
            ? { categoryName: interaction.options.getString('name', true) }
            : {}),
        });
        const embed = new EmbedBuilder()
          .setTitle('Log channels ready')
          .setColor(0x27ae60)
          .setDescription(`Created/saved log category <#${result.categoryId}>.`)
          .addFields(
            Object.entries(result.channels).map(([type, channelId]) => ({
              inline: true,
              name: type,
              value: `<#${channelId}>`,
            })),
          )
          .setFooter({ text: `${result.createdChannels} new channel(s) created.` })
          .setTimestamp();

        await replyPublic(interaction, { embeds: [embed] });
        return;
      }

      await replyEphemeral(interaction, 'Unknown settings command.');
    },
  },
];
