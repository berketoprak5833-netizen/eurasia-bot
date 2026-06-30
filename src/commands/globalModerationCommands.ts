import { EmbedBuilder, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';

import { parseDuration } from '../utils/duration.js';
import { deferPublic, replyEphemeral, replyPublic } from '../utils/responses.js';
import { truncate } from '../utils/text.js';
import type { CommandDefinition } from '../types/command.js';

export const globalModerationCommands: readonly CommandDefinition[] = [
  {
    category: 'global-moderation',
    cooldownSeconds: 5,
    data: new SlashCommandBuilder()
      .setName('gban')
      .setDescription('Globally ban a user across the network.')
      .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
      .addUserOption((option) =>
        option.setName('user').setDescription('User to ban.').setRequired(true),
      )
      .addStringOption((option) =>
        option.setName('reason').setDescription('Reason for the global ban.').setRequired(true),
      )
      .addStringOption((option) =>
        option
          .setName('duration')
          .setDescription('Optional duration such as 7d, 24h, or 2w.')
          .setRequired(false),
      ),
    requiredDiscordPermissions: [PermissionFlagsBits.BanMembers],
    requiredRole: 'MODERATOR',
    async execute(interaction, context) {
      await deferPublic(interaction);

      const user = interaction.options.getUser('user', true);
      const reason = interaction.options.getString('reason', true);
      const duration = interaction.options.getString('duration');
      const result = await context.services.moderation.globalBan({
        client: context.client,
        durationMs: duration ? parseDuration(duration) : undefined,
        moderatorDiscordId: interaction.user.id,
        reason,
        sourceGuildId: interaction.guildId ?? undefined,
        targetDiscordId: user.id,
      });

      await interaction.editReply(
        `Global ban created for <@${user.id}> (${result.id}) and enforced in ${result.enforcedGuilds} servers.`,
      );
    },
  },
  {
    category: 'global-moderation',
    cooldownSeconds: 5,
    data: new SlashCommandBuilder()
      .setName('gunban')
      .setDescription('Lift an active global ban.')
      .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
      .addUserOption((option) =>
        option.setName('user').setDescription('User to unban.').setRequired(true),
      )
      .addStringOption((option) =>
        option.setName('reason').setDescription('Reason for the global unban.').setRequired(true),
      ),
    requiredDiscordPermissions: [PermissionFlagsBits.BanMembers],
    requiredRole: 'MODERATOR',
    async execute(interaction, context) {
      await deferPublic(interaction);

      const user = interaction.options.getUser('user', true);
      const reason = interaction.options.getString('reason', true);
      const count = await context.services.moderation.globalUnban({
        client: context.client,
        moderatorDiscordId: interaction.user.id,
        reason,
        sourceGuildId: interaction.guildId ?? undefined,
        targetDiscordId: user.id,
      });

      await interaction.editReply(
        `Global ban lifted for <@${user.id}> and unenforced in ${count} servers.`,
      );
    },
  },
  {
    category: 'global-moderation',
    cooldownSeconds: 5,
    data: new SlashCommandBuilder()
      .setName('gmute')
      .setDescription('Globally timeout a user across the network.')
      .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
      .addUserOption((option) =>
        option.setName('user').setDescription('User to mute.').setRequired(true),
      )
      .addStringOption((option) =>
        option.setName('duration').setDescription('Duration such as 30m or 12h.').setRequired(true),
      )
      .addStringOption((option) =>
        option.setName('reason').setDescription('Reason for the global mute.').setRequired(true),
      ),
    requiredDiscordPermissions: [PermissionFlagsBits.ModerateMembers],
    requiredRole: 'MODERATOR',
    async execute(interaction, context) {
      await deferPublic(interaction);

      const user = interaction.options.getUser('user', true);
      const result = await context.services.moderation.globalMute({
        client: context.client,
        durationMs: parseDuration(interaction.options.getString('duration', true)),
        moderatorDiscordId: interaction.user.id,
        reason: interaction.options.getString('reason', true),
        sourceGuildId: interaction.guildId ?? undefined,
        targetDiscordId: user.id,
      });

      await interaction.editReply(
        `Global mute created for <@${user.id}> (${result.id}) and enforced in ${result.enforcedGuilds} servers.`,
      );
    },
  },
  {
    category: 'global-moderation',
    cooldownSeconds: 5,
    data: new SlashCommandBuilder()
      .setName('warn')
      .setDescription('Issue a global warning.')
      .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
      .addUserOption((option) =>
        option.setName('user').setDescription('User to warn.').setRequired(true),
      )
      .addStringOption((option) =>
        option.setName('reason').setDescription('Warning reason.').setRequired(true),
      ),
    requiredDiscordPermissions: [PermissionFlagsBits.ModerateMembers],
    requiredRole: 'MODERATOR',
    async execute(interaction, context) {
      const user = interaction.options.getUser('user', true);
      const warningId = await context.services.moderation.warn({
        guildId: interaction.guildId ?? undefined,
        moderatorDiscordId: interaction.user.id,
        reason: interaction.options.getString('reason', true),
        targetDiscordId: user.id,
      });

      await replyPublic(interaction, `Warning created for <@${user.id}>: ${warningId}`);
    },
  },
  {
    category: 'global-moderation',
    cooldownSeconds: 3,
    data: new SlashCommandBuilder()
      .setName('lookup')
      .setDescription('Look up a user across global moderation records.')
      .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
      .addUserOption((option) =>
        option.setName('user').setDescription('User to look up.').setRequired(true),
      ),
    requiredDiscordPermissions: [PermissionFlagsBits.ModerateMembers],
    requiredRole: 'HELPER',
    async execute(interaction, context) {
      const user = interaction.options.getUser('user', true);
      const lookup = await context.services.moderation.lookup(user.id);
      const embed = new EmbedBuilder()
        .setTitle(`Moderation lookup: ${user.tag}`)
        .setColor(0x2f80ed)
        .addFields(
          { name: 'Active bans', value: String(lookup.activeBans), inline: true },
          { name: 'Active mutes', value: String(lookup.activeMutes), inline: true },
          { name: 'Blacklist entries', value: String(lookup.activeBlacklistEntries), inline: true },
          {
            name: 'Recent warnings',
            value:
              lookup.warnings.map((warning) => `- ${truncate(warning.reason, 120)}`).join('\n') ||
              'None',
          },
          {
            name: 'Moderator notes',
            value: lookup.notes.map((note) => `- ${truncate(note.note, 120)}`).join('\n') || 'None',
          },
        )
        .setTimestamp();

      await replyEphemeral(interaction, { embeds: [embed] });
    },
  },
];
