import { ActionRowBuilder, EmbedBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, } from 'discord.js';
import { customIds, parseApplicationTemplateId } from '../utils/customIds.js';
import { isGuildTextChannel } from '../utils/discord.js';
import { replyEphemeral } from '../utils/responses.js';
export async function handleButtonInteraction(interaction, context) {
    if (!interaction.inCachedGuild()) {
        await replyEphemeral(interaction, 'This action can only be used inside a server.');
        return;
    }
    if (interaction.customId === customIds.ticketOpen) {
        const modal = new ModalBuilder()
            .setCustomId(customIds.ticketSubmit)
            .setTitle('Open a ticket')
            .addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder()
            .setCustomId('subject')
            .setLabel('Subject')
            .setMaxLength(120)
            .setRequired(true)
            .setStyle(TextInputStyle.Short)), new ActionRowBuilder().addComponents(new TextInputBuilder()
            .setCustomId('details')
            .setLabel('Details')
            .setMaxLength(1000)
            .setRequired(false)
            .setStyle(TextInputStyle.Paragraph)));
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
        await context.services.logChannels.sendLog(interaction.guild, 'tickets', {
            color: 0x2f80ed,
            description: `<@${interaction.user.id}> claimed <#${interaction.channelId}>.`,
            title: 'Ticket claimed',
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
            .addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder()
            .setCustomId('reason')
            .setLabel('Close reason')
            .setMaxLength(500)
            .setRequired(true)
            .setStyle(TextInputStyle.Paragraph)));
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
            modal.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder()
                .setCustomId(`answer_${index}`)
                .setLabel(limitTextInputLabel(question))
                .setMaxLength(1000)
                .setRequired(true)
                .setStyle(TextInputStyle.Paragraph)));
        }
        await interaction.showModal(modal);
        return;
    }
    await replyEphemeral(interaction, 'This button is no longer supported.');
}
export async function handleModalSubmit(interaction, context) {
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
        await context.services.logChannels.sendLog(interaction.guild, 'tickets', {
            color: result.created ? 0x27ae60 : 0xf2c94c,
            description: result.created
                ? `<@${interaction.user.id}> opened <#${result.channelId}> from a ticket panel.`
                : `<@${interaction.user.id}> tried to open a duplicate ticket from a panel.`,
            fields: [
                { name: 'Ticket', value: `<#${result.channelId}>`, inline: true },
                { name: 'Ticket ID', value: result.ticketId, inline: true },
            ],
            title: result.created ? 'Ticket opened' : 'Duplicate ticket prevented',
        });
        await replyEphemeral(interaction, result.created
            ? `Ticket opened: <#${result.channelId}>`
            : `You already have an open ticket: <#${result.channelId}>`);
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
        const closeReason = interaction.fields.getTextInputValue('reason');
        await context.services.tickets.closeTicket({
            channelId,
            closedByDiscordId: interaction.user.id,
            guild: interaction.guild,
            reason: closeReason,
        });
        await context.services.logChannels.sendLog(interaction.guild, 'tickets', {
            color: 0xeb5757,
            description: `<@${interaction.user.id}> closed ticket channel \`${channelId}\`.`,
            fields: [{ name: 'Reason', value: closeReason }],
            title: 'Ticket closed',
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
        await context.services.logChannels.sendLog(interaction.guild, 'applications', {
            color: 0x2f80ed,
            description: `<@${interaction.user.id}> submitted **${submission.templateName}**.`,
            fields: [{ name: 'Submission ID', value: submission.id, inline: true }],
            title: 'Application submitted',
        });
        await replyEphemeral(interaction, 'Application submitted.');
        return;
    }
    await replyEphemeral(interaction, 'This form is no longer supported.');
}
async function sendApplicationReviewMessage(interaction, context, input) {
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
    await channel.send({ embeds: [embed] }).catch((error) => {
        context.logger.warn({ error }, 'Failed to send application review message');
    });
}
function limitTextInputLabel(value) {
    return value.length > 45 ? `${value.slice(0, 42)}...` : value;
}
function limitModalTitle(value) {
    return value.length > 45 ? `${value.slice(0, 42)}...` : value;
}
//# sourceMappingURL=componentRouter.js.map