import { ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, EmbedBuilder, PermissionFlagsBits, } from 'discord.js';
import { customIds } from '../utils/customIds.js';
export class TicketService {
    prisma;
    auditLogs;
    staff;
    constructor(prisma, auditLogs, staff) {
        this.prisma = prisma;
        this.auditLogs = auditLogs;
        this.staff = staff;
    }
    async createTicket(input) {
        const existingTicket = await this.prisma.ticket.findFirst({
            orderBy: { createdAt: 'desc' },
            select: {
                channelId: true,
                id: true,
            },
            where: {
                creatorDiscordId: input.creatorDiscordId,
                guildId: input.guild.id,
                status: { in: ['OPEN', 'CLAIMED'] },
            },
        });
        if (existingTicket) {
            if (!existingTicket.channelId) {
                await this.prisma.ticket.update({
                    data: {
                        closedAt: new Date(),
                        closedReason: 'Ticket channel was missing; stale ticket auto-closed.',
                        status: 'CLOSED',
                    },
                    where: { id: existingTicket.id },
                });
            }
            else {
                const existingChannel = await input.guild.channels
                    .fetch(existingTicket.channelId)
                    .catch(() => null);
                if (existingChannel) {
                    return {
                        channelId: existingTicket.channelId,
                        created: false,
                        ticketId: existingTicket.id,
                    };
                }
                await this.prisma.ticket.update({
                    data: {
                        closedAt: new Date(),
                        closedReason: 'Ticket channel was missing; stale ticket auto-closed.',
                        status: 'CLOSED',
                    },
                    where: { id: existingTicket.id },
                });
            }
        }
        const staffRoleIds = await this.prisma.roleSyncMapping.findMany({
            select: { roleId: true },
            where: { guildId: input.guild.id },
        });
        const permissionOverwrites = [
            {
                deny: [PermissionFlagsBits.ViewChannel],
                id: input.guild.roles.everyone,
            },
            {
                allow: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.ReadMessageHistory,
                ],
                id: input.creatorDiscordId,
            },
            ...staffRoleIds.map((mapping) => ({
                allow: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.ReadMessageHistory,
                    PermissionFlagsBits.ManageMessages,
                ],
                id: mapping.roleId,
            })),
        ];
        const member = await input.guild.members.fetch(input.creatorDiscordId).catch(() => undefined);
        const channel = await input.guild.channels.create({
            name: makeTicketChannelName(member?.displayName ?? input.creatorDiscordId),
            permissionOverwrites,
            topic: `Ticket opened by ${input.creatorDiscordId}: ${input.subject}`,
            type: ChannelType.GuildText,
        });
        const ticket = await this.prisma.ticket.create({
            data: {
                channelId: channel.id,
                creatorDiscordId: input.creatorDiscordId,
                guildId: input.guild.id,
                subject: input.subject,
            },
        });
        const embed = new EmbedBuilder()
            .setTitle(input.subject)
            .setDescription(input.details ?? 'A staff member will be with you soon.')
            .setColor(0x2f80ed)
            .addFields({ name: 'Opened by', value: `<@${input.creatorDiscordId}>`, inline: true }, { name: 'Status', value: 'Open', inline: true })
            .setFooter({ text: `Ticket ID: ${ticket.id}` })
            .setTimestamp();
        const row = new ActionRowBuilder().addComponents(new ButtonBuilder()
            .setCustomId(customIds.ticketClaim)
            .setLabel('Claim')
            .setStyle(ButtonStyle.Primary), new ButtonBuilder()
            .setCustomId(customIds.ticketCloseOpen)
            .setLabel('Close')
            .setStyle(ButtonStyle.Danger));
        await channel.send({
            content: `<@${input.creatorDiscordId}>`,
            embeds: [embed],
            components: [row],
            allowedMentions: { users: [input.creatorDiscordId] },
        });
        await this.auditLogs.record({
            action: 'TICKET_CREATED',
            actorDiscordId: input.creatorDiscordId,
            guildId: input.guild.id,
            metadata: { channelId: channel.id, ticketId: ticket.id },
            targetDiscordId: input.creatorDiscordId,
        });
        return { channelId: channel.id, created: true, ticketId: ticket.id };
    }
    async claimTicket(input) {
        const ticket = await this.prisma.ticket.update({
            data: {
                claimedByDiscordId: input.staffDiscordId,
                status: 'CLAIMED',
            },
            where: { channelId: input.channelId },
        });
        await Promise.all([
            this.auditLogs.record({
                action: 'TICKET_CLAIMED',
                actorDiscordId: input.staffDiscordId,
                guildId: input.guildId,
                metadata: { ticketId: ticket.id },
                targetDiscordId: ticket.creatorDiscordId,
            }),
            this.staff.record({
                actionType: 'TICKET_CLAIM',
                guildId: input.guildId,
                staffDiscordId: input.staffDiscordId,
                targetId: ticket.id,
            }),
        ]);
    }
    async closeTicket(input) {
        const ticket = await this.prisma.ticket.update({
            data: {
                closedAt: new Date(),
                closedReason: input.reason,
                status: 'CLOSED',
            },
            where: { channelId: input.channelId },
        });
        const channel = await input.guild.channels.fetch(input.channelId).catch(() => undefined);
        if (channel && 'delete' in channel) {
            await channel.delete(`Ticket closed: ${input.reason}`).catch(() => undefined);
        }
        await Promise.all([
            this.auditLogs.record({
                action: 'TICKET_CLOSED',
                actorDiscordId: input.closedByDiscordId,
                guildId: input.guild.id,
                metadata: { reason: input.reason, ticketId: ticket.id },
                targetDiscordId: ticket.creatorDiscordId,
            }),
            this.staff.record({
                actionType: 'TICKET_CLOSE',
                guildId: input.guild.id,
                staffDiscordId: input.closedByDiscordId,
                targetId: ticket.id,
            }),
        ]);
    }
    async listOpenTickets(input) {
        return this.prisma.ticket.findMany({
            orderBy: { createdAt: 'desc' },
            take: Math.min(Math.max(input?.limit ?? 10, 1), 25),
            where: {
                ...(input?.guildId ? { guildId: input.guildId } : {}),
                status: { in: ['OPEN', 'CLAIMED'] },
            },
        });
    }
}
function makeTicketChannelName(displayName) {
    const safeName = displayName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 24);
    return `ticket-${safeName || 'member'}`;
}
//# sourceMappingURL=ticketService.js.map