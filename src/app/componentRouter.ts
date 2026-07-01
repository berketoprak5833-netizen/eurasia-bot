import {
  ActionRowBuilder,
  EmbedBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  type ButtonInteraction,
  type ModalSubmitInteraction,
} from 'discord.js';

import type { BotContext } from '../types/context.js';
import { customIds, parseApplicationTemplateId } from '../utils/customIds.js';
import { isGuildTextChannel } from '../utils/discord.js';
import { replyEphemeral } from '../utils/responses.js';

export async function handleButtonInteraction(
  interaction: ButtonInteraction,
  context: BotContext,
): Promise<void> {
  if (!interaction.inCachedGuild()) {
    await replyEphemeral(interaction, 'This action can only be used inside a server.');
    return;
  }

  if (interaction.customId === customIds.ticketOpen) {
    const modal = new ModalBuilder()
      .setCustomId(customIds.ticketSubmit)
      .setTitle('Open a ticket')
      .addComponents(
        new ActionRowBuilder<TextInputBuilder>().addComponents(
          new TextInputBuilder()
            .setCustomId('subject')
            .setLabel('Subject')
            .setMaxLength(120)
            .setRequired(true)
            .setStyle(TextInputStyle.Short),
        ),
        new ActionRowBuilder<TextInputBuilder>().addComponents(
          new TextInputBuilder()
            .setCustomId('details')
            .setLabel('Details')
            .setMaxLength(1000)
            .setRequired(false)
            .setStyle(TextInputStyle.Paragraph),
        ),
      );

    await interaction.showModal(modal);
    return;
  }

  if (interaction.customId === customIds.ticketClaim) {
    const allowed = await context.services.roleSync.assertMemberRole(interaction.member, 'HELPER');

    if (!allowed) {
      await replyEphemeral(interaction, 'You need the helper network role to claim tickets.');
      return;
    }

    await context.services.tickets.claimTicket({
      channelId: interaction.channelId,
      guildId: interaction.guildId,
      staffDiscordId: interaction.user.id,
    });
    await replyEphemeral(interaction, 'Ticket claimed.');
    return;
  }

  if (interaction.customId === customIds.ticketCloseOpen) {
    const allowed = await context.services.roleSync.assertMemberRole(interaction.member, 'HELPER');

    if (!allowed) {
      await replyEphemeral(interaction, 'You need the helper network role to close tickets.');
      return;
    }

    const modal = new ModalBuilder()
      .setCustomId(customIds.ticketCloseSubmit)
      .setTitle('Close ticket')
      .addComponents(
        new ActionRowBuilder<TextInputBuilder>().addComponents(
          new TextInputBuilder()
            .setCustomId('reason')
            .setLabel('Close reason')
            .setMaxLength(500)
            .setRequired(true)
            .setStyle(TextInputStyle.Paragraph),
        ),
      );

    await interaction.showModal(modal);
    return;
  }

  if (interaction.customId.startsWith('application:open:')) {
    const templateId = parseApplicationTemplateId(interaction.customId, 'open');
    const template = await context.services.applications.getTemplate(templateId);

    if (!template || template.questions.length === 0) {
      await replyEphemeral(interaction, 'This application panel is no longer active.');
      return;
    }

    const modal = new ModalBuilder()
      .setCustomId(customIds.applicationSubmit(template.id))
      .setTitle(limitModalTitle(template.name));

    for (const [index, question] of template.questions.slice(0, 5).entries()) {
      modal.addComponents(
        new ActionRowBuilder<TextInputBuilder>().addComponents(
          new TextInputBuilder()
            .setCustomId(`answer_${index}`)
            .setLabel(limitTextInputLabel(question))
            .setMaxLength(1000)
            .setRequired(true)
            .setStyle(TextInputStyle.Paragraph),
        ),
      );
    }

    await interaction.showModal(modal);
    return;
  }

  await replyEphemeral(interaction, 'This button is no longer supported.');
}

export async function handleModalSubmit(
  interaction: ModalSubmitInteraction,
  context: BotContext,
): Promise<void> {
  if (!interaction.inCachedGuild()) {
    await replyEphemeral(interaction, 'This action can only be used inside a server.');
    return;
  }

  if (interaction.customId === customIds.ticketSubmit) {
    const details = interaction.fields.getTextInputValue('details');
    const result = await context.services.tickets.createTicket({
      creatorDiscordId: interaction.user.id,
      guild: interaction.guild,
      subject: interaction.fields.getTextInputValue('subject'),
      ...(details ? { details } : {}),
    });

    await replyEphemeral(
      interaction,
      result.created
        ? `Ticket opened: <#${result.channelId}>`
        : `You already have an open ticket: <#${result.channelId}>`,
    );
    return;
  }

  if (interaction.customId === customIds.ticketCloseSubmit) {
    const allowed = await context.services.roleSync.assertMemberRole(interaction.member, 'HELPER');

    if (!allowed) {
      await replyEphemeral(interaction, 'You need the helper network role to close tickets.');
      return;
    }

    const channelId = interaction.channelId ?? interaction.channel?.id;

    if (!channelId) {
      await replyEphemeral(interaction, 'This ticket channel could not be found.');
      return;
    }

    await context.services.tickets.closeTicket({
      channelId,
      closedByDiscordId: interaction.user.id,
      guild: interaction.guild,
      reason: interaction.fields.getTextInputValue('reason'),
    });
    await replyEphemeral(interaction, 'Ticket closed.');
    return;
  }

  if (interaction.customId.startsWith('application:submit:')) {
    const templateId = parseApplicationTemplateId(interaction.customId, 'submit');
    const template = await context.services.applications.getTemplate(templateId);

    if (!template) {
      await replyEphemeral(interaction, 'This application panel is no longer active.');
      return;
    }

    const answers = template.questions.slice(0, 5).map((question, index) => ({
      answer: interaction.fields.getTextInputValue(`answer_${index}`),
      question,
    }));
    const submission = await context.services.applications.submit({
      answers,
      applicantDiscordId: interaction.user.id,
      guildId: interaction.guildId,
      templateId,
    });

    await sendApplicationReviewMessage(interaction, context, {
      answers,
      reviewChannelId: submission.reviewChannelId,
      submissionId: submission.id,
      templateName: submission.templateName,
    });
    await replyEphemeral(interaction, 'Application submitted.');
    return;
  }

  await replyEphemeral(interaction, 'This form is no longer supported.');
}

async function sendApplicationReviewMessage(
  interaction: ModalSubmitInteraction<'cached'>,
  context: BotContext,
  input: {
    readonly answers: readonly { readonly answer: string; readonly question: string }[];
    readonly reviewChannelId: string | null;
    readonly submissionId: string;
    readonly templateName: string;
  },
): Promise<void> {
  if (!input.reviewChannelId) {
    return;
  }

  const channel = await interaction.guild.channels.fetch(input.reviewChannelId).catch(() => null);

  if (!isGuildTextChannel(channel)) {
    return;
  }

  const embed = new EmbedBuilder()
    .setTitle(`Application: ${input.templateName}`)
    .setColor(0x2f80ed)
    .setDescription(`Applicant: <@${interaction.user.id}>`)
    .setFooter({ text: `Submission ID: ${input.submissionId}` })
    .setTimestamp();

  for (const answer of input.answers.slice(0, 5)) {
    embed.addFields({
      name: answer.question.slice(0, 256),
      value: answer.answer.slice(0, 1024) || 'No answer',
    });
  }

  await channel.send({ embeds: [embed] }).catch((error: unknown) => {
    context.logger.warn({ error }, 'Failed to send application review message');
  });
}

function limitTextInputLabel(value: string): string {
  return value.length > 45 ? `${value.slice(0, 42)}...` : value;
}

function limitModalTitle(value: string): string {
  return value.length > 45 ? `${value.slice(0, 42)}...` : value;
}
