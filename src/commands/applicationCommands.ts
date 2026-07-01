import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  EmbedBuilder,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from 'discord.js';

import type { ApplicationSubmissionStatus } from '../generated/prisma/enums.js';
import type { CommandDefinition } from '../types/command.js';
import { customIds } from '../utils/customIds.js';
import { isGuildTextChannel } from '../utils/discord.js';
import { replyEphemeral, replyPublic } from '../utils/responses.js';

export const applicationCommands: readonly CommandDefinition[] = [
  {
    category: 'applications',
    cooldownSeconds: 10,
    data: new SlashCommandBuilder()
      .setName('application')
      .setDescription('Create and manage member application panels.')
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
      .addSubcommand((subcommand) =>
        subcommand
          .setName('panel')
          .setDescription('Create and send an application panel.')
          .addChannelOption((option) =>
            option
              .setName('channel')
              .setDescription('Channel where the application panel will be posted.')
              .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
              .setRequired(true),
          )
          .addStringOption((option) =>
            option
              .setName('name')
              .setDescription('Application name.')
              .setMaxLength(80)
              .setRequired(true),
          )
          .addStringOption((option) =>
            option
              .setName('description')
              .setDescription('Application panel description.')
              .setMaxLength(1000)
              .setRequired(true),
          )
          .addStringOption((option) =>
            option
              .setName('questions')
              .setDescription('Separate questions with |, max 5 questions.')
              .setMaxLength(900)
              .setRequired(true),
          )
          .addChannelOption((option) =>
            option
              .setName('review_channel')
              .setDescription('Where submitted applications should be sent.')
              .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
              .setRequired(false),
          ),
      )
      .addSubcommand((subcommand) =>
        subcommand.setName('pending').setDescription('List pending applications.'),
      )
      .addSubcommand((subcommand) =>
        subcommand
          .setName('review')
          .setDescription('Approve or reject an application.')
          .addStringOption((option) =>
            option
              .setName('submission_id')
              .setDescription('Application submission ID.')
              .setRequired(true),
          )
          .addStringOption((option) =>
            option
              .setName('decision')
              .setDescription('Review decision.')
              .setRequired(true)
              .addChoices(
                { name: 'Approve', value: 'APPROVED' },
                { name: 'Reject', value: 'REJECTED' },
              ),
          )
          .addStringOption((option) =>
            option
              .setName('note')
              .setDescription('Optional staff note.')
              .setMaxLength(500)
              .setRequired(false),
          ),
      )
      .addSubcommand((subcommand) =>
        subcommand.setName('templates').setDescription('List active application templates.'),
      ),
    requiredDiscordPermissions: [PermissionFlagsBits.ManageGuild],
    requiredRole: 'COUNTRY_ADMIN',
    async execute(interaction, context) {
      if (!interaction.inCachedGuild()) {
        await replyEphemeral(interaction, 'Applications can only be used inside a server.');
        return;
      }

      const subcommand = interaction.options.getSubcommand();

      if (subcommand === 'panel') {
        const selectedChannel = interaction.options.getChannel('channel', true);
        const channel = await interaction.guild.channels.fetch(selectedChannel.id);

        if (!isGuildTextChannel(channel)) {
          await replyEphemeral(interaction, 'Choose a text or announcement channel.');
          return;
        }

        const reviewChannel = interaction.options.getChannel('review_channel');
        const questions = parseQuestions(interaction.options.getString('questions', true));

        if (questions.length === 0) {
          await replyEphemeral(interaction, 'Add at least one question.');
          return;
        }

        const template = await context.services.applications.createTemplate({
          createdByDiscordId: interaction.user.id,
          description: interaction.options.getString('description', true),
          guildId: interaction.guildId,
          name: interaction.options.getString('name', true),
          questions,
          ...(reviewChannel ? { reviewChannelId: reviewChannel.id } : {}),
        });
        const embed = new EmbedBuilder()
          .setTitle(template.name)
          .setDescription(template.description)
          .setColor(0x27ae60)
          .addFields({
            name: 'Questions',
            value: template.questions
              .map((question, index) => `${index + 1}. ${question}`)
              .join('\n'),
          })
          .setFooter({ text: `Template ID: ${template.id}` })
          .setTimestamp();
        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder()
            .setCustomId(customIds.applicationOpen(template.id))
            .setLabel('Apply')
            .setStyle(ButtonStyle.Success),
        );
        const message = await channel.send({ embeds: [embed], components: [row] });

        await context.services.auditLogs.record({
          action: 'APPLICATION_PANEL_SENT',
          actorDiscordId: interaction.user.id,
          guildId: interaction.guildId,
          metadata: {
            channelId: channel.id,
            messageId: message.id,
            templateId: template.id,
          },
        });
        await context.services.logChannels.sendLog(interaction.guild, 'applications', {
          color: 0x27ae60,
          description: `<@${interaction.user.id}> sent **${template.name}** applications in <#${channel.id}>.`,
          fields: [
            { name: 'Template ID', value: template.id, inline: true },
            { name: 'Questions', value: String(template.questions.length), inline: true },
          ],
          title: 'Application panel sent',
        });
        await replyPublic(interaction, `Application panel sent: ${message.url}`);
        return;
      }

      if (subcommand === 'pending') {
        const pending = await context.services.applications.listPending(interaction.guildId);
        const embed = new EmbedBuilder()
          .setTitle('Pending applications')
          .setColor(pending.length === 0 ? 0x27ae60 : 0xf2c94c)
          .setDescription(
            pending.length === 0
              ? 'No pending applications.'
              : pending
                  .map(
                    (submission, index) =>
                      `**#${index + 1}** \`${submission.id}\`\nApplicant: <@${
                        submission.applicantDiscordId
                      }> | Created ${formatDiscordTime(submission.createdAt)}`,
                  )
                  .join('\n\n'),
          )
          .setTimestamp();

        await replyPublic(interaction, { embeds: [embed] });
        return;
      }

      if (subcommand === 'templates') {
        const templates = await context.services.applications.listTemplates(interaction.guildId);
        const embed = new EmbedBuilder()
          .setTitle('Application templates')
          .setColor(templates.length === 0 ? 0xf2c94c : 0x2f80ed)
          .setDescription(
            templates.length === 0
              ? 'No active application templates.'
              : templates
                  .map(
                    (template, index) =>
                      `**#${index + 1}** **${template.name}**\nID: \`${template.id}\` | Questions: ${
                        template.questions.length
                      }${
                        template.reviewChannelId ? ` | Reviews: <#${template.reviewChannelId}>` : ''
                      }`,
                  )
                  .join('\n\n'),
          )
          .setTimestamp();

        await replyPublic(interaction, { embeds: [embed] });
        return;
      }

      const note = interaction.options.getString('note');
      const decision = interaction.options.getString('decision', true) as Extract<
        ApplicationSubmissionStatus,
        'APPROVED' | 'REJECTED'
      >;

      await context.services.applications.review({
        guildId: interaction.guildId,
        reviewerDiscordId: interaction.user.id,
        status: decision,
        submissionId: interaction.options.getString('submission_id', true),
        ...(note ? { note } : {}),
      });
      await context.services.logChannels.sendLog(interaction.guild, 'applications', {
        color: decision === 'APPROVED' ? 0x27ae60 : 0xeb5757,
        description: `<@${interaction.user.id}> marked application \`${interaction.options.getString(
          'submission_id',
          true,
        )}\` as **${decision}**.`,
        ...(note ? { fields: [{ name: 'Note', value: note }] } : {}),
        title: 'Application reviewed',
      });
      await replyPublic(interaction, `Application marked **${decision}**.`);
    },
  },
];

function parseQuestions(raw: string): readonly string[] {
  return raw
    .split('|')
    .map((question) => question.trim())
    .filter(Boolean)
    .slice(0, 5);
}

function formatDiscordTime(date: Date): string {
  return `<t:${Math.floor(date.getTime() / 1000)}:R>`;
}
