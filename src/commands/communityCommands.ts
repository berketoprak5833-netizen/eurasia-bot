import { ChannelType, EmbedBuilder, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';

import type { CommandDefinition } from '../types/command.js';
import { isGuildTextChannel } from '../utils/discord.js';
import { replyEphemeral } from '../utils/responses.js';

export const communityCommands: readonly CommandDefinition[] = [
  {
    category: 'community',
    cooldownSeconds: 10,
    data: new SlashCommandBuilder()
      .setName('countries')
      .setDescription('Show country servers known to the network.')
      .addSubcommand((subcommand) =>
        subcommand.setName('list').setDescription('List all known country servers.'),
      ),
    requiredRole: 'HELPER',
    async execute(interaction, context) {
      const countries = await context.services.analytics.listCountryServers();
      const embed = new EmbedBuilder()
        .setTitle('Network countries')
        .setColor(0x2f80ed)
        .setDescription(
          countries.length === 0
            ? 'No country servers are tracked yet.'
            : countries
                .map((server) => {
                  const country = server.countryCode ?? 'No country code';
                  const members =
                    server.memberCount === null
                      ? 'members not snapshotted'
                      : `${server.memberCount} members`;

                  return `**${country}** - ${server.name} (${members})`;
                })
                .slice(0, 30)
                .join('\n'),
        )
        .setTimestamp();

      await replyEphemeral(interaction, { embeds: [embed] });
    },
  },
  {
    category: 'community',
    cooldownSeconds: 10,
    data: new SlashCommandBuilder()
      .setName('qotd')
      .setDescription('Manage question of the day posts.')
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
      .addSubcommand((subcommand) =>
        subcommand
          .setName('post')
          .setDescription('Post a question of the day.')
          .addChannelOption((option) =>
            option
              .setName('channel')
              .setDescription('Channel where QOTD will be posted.')
              .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
              .setRequired(true),
          )
          .addStringOption((option) =>
            option
              .setName('question')
              .setDescription('The question.')
              .setMaxLength(500)
              .setRequired(true),
          ),
      )
      .addSubcommand((subcommand) =>
        subcommand
          .setName('close')
          .setDescription('Close the latest open QOTD.')
          .addChannelOption((option) =>
            option
              .setName('channel')
              .setDescription('Only close the latest QOTD in this channel.')
              .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
              .setRequired(false),
          ),
      )
      .addSubcommand((subcommand) =>
        subcommand.setName('list').setDescription('List recent QOTD posts.'),
      ),
    requiredDiscordPermissions: [PermissionFlagsBits.ManageMessages],
    requiredRole: 'COUNTRY_ADMIN',
    async execute(interaction, context) {
      if (!interaction.inCachedGuild()) {
        await replyEphemeral(interaction, 'QOTD can only be used inside a server.');
        return;
      }

      const subcommand = interaction.options.getSubcommand();

      if (subcommand === 'post') {
        const selectedChannel = interaction.options.getChannel('channel', true);
        const channel = await interaction.guild.channels.fetch(selectedChannel.id);

        if (!isGuildTextChannel(channel)) {
          await replyEphemeral(interaction, 'Choose a text or announcement channel.');
          return;
        }

        const question = interaction.options.getString('question', true);
        const embed = new EmbedBuilder()
          .setTitle('Question of the Day')
          .setDescription(question)
          .setColor(0xf2c94c)
          .setFooter({ text: 'Reply in this channel with your answer.' })
          .setTimestamp();
        const message = await channel.send({ embeds: [embed] });
        const qotdId = await context.services.qotd.recordPostedQuestion({
          channelId: channel.id,
          createdByDiscordId: interaction.user.id,
          guildId: interaction.guildId,
          messageId: message.id,
          question,
        });

        await replyEphemeral(interaction, `QOTD posted: ${message.url}\nID: \`${qotdId}\``);
        return;
      }

      if (subcommand === 'close') {
        const channel = interaction.options.getChannel('channel');
        const closedId = await context.services.qotd.closeLatest({
          closedByDiscordId: interaction.user.id,
          guildId: interaction.guildId,
          ...(channel ? { channelId: channel.id } : {}),
        });

        await replyEphemeral(
          interaction,
          closedId ? `Closed QOTD: \`${closedId}\`` : 'No open QOTD was found.',
        );
        return;
      }

      const recent = await context.services.qotd.listRecent(interaction.guildId);
      await replyEphemeral(
        interaction,
        recent.length === 0
          ? 'No QOTD posts yet.'
          : recent
              .map(
                (qotd) =>
                  `\`${qotd.id}\` - ${qotd.status} - <#${qotd.channelId}> - ${qotd.question.slice(0, 80)}`,
              )
              .join('\n'),
      );
    },
  },
];
