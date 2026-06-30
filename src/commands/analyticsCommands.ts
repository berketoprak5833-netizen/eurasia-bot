import { EmbedBuilder, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';

import type { CommandDefinition } from '../types/command.js';
import { normalizeCountryCode } from '../utils/text.js';
import { replyEphemeral, replyPublic } from '../utils/responses.js';

export const analyticsCommands: readonly CommandDefinition[] = [
  {
    category: 'analytics',
    data: new SlashCommandBuilder()
      .setName('countrystats')
      .setDescription('Show country server analytics.')
      .addStringOption((option) =>
        option.setName('country').setDescription('Two-letter country code.').setRequired(false),
      ),
    requiredRole: 'HELPER',
    async execute(interaction, context) {
      const countryCode = normalizeCountryCode(interaction.options.getString('country'));
      const stats = await context.services.analytics.getCountryStats(countryCode);
      const embed = new EmbedBuilder()
        .setTitle(countryCode ? `${countryCode} country stats` : 'Network country stats')
        .setColor(0x27ae60)
        .addFields(
          { name: 'Servers', value: String(stats.servers), inline: true },
          { name: 'Tracked members', value: String(stats.members), inline: true },
          { name: 'Joins 7d', value: String(stats.joins7d), inline: true },
          { name: 'Leaves 7d', value: String(stats.leaves7d), inline: true },
        )
        .setTimestamp();

      await replyPublic(interaction, { embeds: [embed] });
    },
  },
  {
    category: 'analytics',
    cooldownSeconds: 15,
    data: new SlashCommandBuilder()
      .setName('missingmembers')
      .setDescription('Find members present in a country server but missing from the main server.')
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
      .addStringOption((option) =>
        option
          .setName('country')
          .setDescription('Two-letter country code. Defaults to this server if empty.')
          .setMinLength(2)
          .setMaxLength(2)
          .setRequired(false),
      )
      .addStringOption((option) =>
        option
          .setName('country_server')
          .setDescription('Optional Discord guild ID of the country server.')
          .setRequired(false),
      ),
    requiredDiscordPermissions: [PermissionFlagsBits.ManageGuild],
    requiredRole: 'COUNTRY_ADMIN',
    async execute(interaction, context) {
      const mainGuildId = context.config.discord.mainGuildId;

      if (!mainGuildId) {
        await replyEphemeral(interaction, 'MAIN_GUILD_ID is not configured.');
        return;
      }

      const countryCode = normalizeCountryCode(interaction.options.getString('country'));
      let countryGuildId = interaction.options.getString('country_server') ?? undefined;
      let countryName = countryGuildId ?? 'this country server';

      if (!countryGuildId && countryCode) {
        const countryServer = await context.services.analytics.findCountryServerByCode(countryCode);

        if (!countryServer) {
          await replyEphemeral(
            interaction,
            `No active server is configured for country code **${countryCode}**. Use \`/countries set\` first.`,
          );
          return;
        }

        countryGuildId = countryServer.guildId;
        countryName = countryServer.displayName;
      }

      if (!countryGuildId) {
        if (!interaction.inCachedGuild()) {
          await replyEphemeral(
            interaction,
            'Run this inside a country server, or pass a country code/server ID.',
          );
          return;
        }

        const countries = await context.services.analytics.listCountryServers();
        const currentServer = countries.find((server) => server.guildId === interaction.guildId);

        if (currentServer?.isMain) {
          await replyEphemeral(
            interaction,
            'Run this inside a country server, or use the country option from the main server.',
          );
          return;
        }

        countryGuildId = interaction.guildId;
        countryName = currentServer?.displayName ?? interaction.guild.name;
      }

      const missing = await context.services.analytics
        .findMissingMembers(context.client, countryGuildId, mainGuildId)
        .catch(async (error: unknown) => {
          context.logger.warn(
            { error, countryGuildId, mainGuildId },
            'Failed to find missing country members',
          );
          await replyEphemeral(
            interaction,
            'I could not read the member lists. Make sure the bot is in both servers and Server Members Intent is enabled.',
          );
          return undefined;
        });

      if (!missing) {
        return;
      }

      await replyPublic(
        interaction,
        missing.length === 0
          ? `No missing members found for **${countryName}**.`
          : `Missing from main server for **${countryName}** (${missing.length}): ${missing
              .slice(0, 30)
              .map((id) => `<@${id}>`)
              .join(', ')}${missing.length > 30 ? `\nAnd ${missing.length - 30} more.` : ''}`,
      );
    },
  },
  {
    category: 'analytics',
    data: new SlashCommandBuilder().setName('networkstats').setDescription('Show network totals.'),
    requiredRole: 'HELPER',
    async execute(interaction, context) {
      const stats = await context.services.analytics.getNetworkStats(context.client);
      const embed = new EmbedBuilder()
        .setTitle('Network stats')
        .setColor(0x2f80ed)
        .addFields(
          { name: 'Guilds', value: String(stats.guilds), inline: true },
          { name: 'Approx. members', value: String(stats.membersApproximate), inline: true },
          { name: 'Active global bans', value: String(stats.activeGlobalBans), inline: true },
          { name: 'Open tickets', value: String(stats.openTickets), inline: true },
        )
        .setTimestamp();

      await replyPublic(interaction, { embeds: [embed] });
    },
  },
];
