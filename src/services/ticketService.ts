import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  EmbedBuilder,
  PermissionFlagsBits,
  type Guild,
  type OverwriteResolvable,
} from 'discord.js';

import type { DatabaseClient } from '../database/prisma.js';
import { customIds } from '../utils/customIds.js';
import type { AuditLogService } from './auditLogService.js';
import type { StaffService } from './staffService.js';

export class TicketService {
  public constructor(
    private readonly prisma: DatabaseClient,
    private readonly auditLogs: AuditLogService,
    private readonly staff: StaffService,
  ) {}

  public async createTicket(input: {
    readonly creatorDiscordId: string;
    readonly guild: Guild;
    readonly subject: string;
    readonly details?: string;
  }): Promise<{ readonly channelId: string; readonly ticketId: string }> {
    const staffRoleIds = await this.prisma.roleSyncMapping.findMany({
      select: { roleId: true },
      where: { guildId: input.guild.id },
    });
    const permissionOverwrites: OverwriteResolvable[] = [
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

    const channel = await input.guild.channels.create({
      name: `ticket-${input.creatorDiscordId.slice(-6)}`,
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
      .addFields({ name: 'Opened by', value: `<@${input.creatorDiscordId}>`, inline: true })
      .setFooter({ text: `Ticket ID: ${ticket.id}` })
      .setTimestamp();
    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(customIds.ticketClaim)
        .setLabel('Claim')
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId(customIds.ticketCloseOpen)
        .setLabel('Close')
        .setStyle(ButtonStyle.Danger),
    );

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

    return { channelId: channel.id, ticketId: ticket.id };
  }

  public async claimTicket(input: {
    readonly channelId: string;
    readonly guildId: string;
    readonly staffDiscordId: string;
  }): Promise<void> {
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

  public async closeTicket(input: {
    readonly channelId: string;
    readonly closedByDiscordId: string;
    readonly guild: Guild;
    readonly reason: string;
  }): Promise<void> {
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

  public async listOpenTickets(limit = 50): Promise<
    readonly {
      readonly id: string;
      readonly guildId: string;
      readonly subject: string;
      readonly creatorDiscordId: string;
      readonly status: string;
      readonly createdAt: Date;
    }[]
  > {
    return this.prisma.ticket.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
      where: { status: { in: ['OPEN', 'CLAIMED'] } },
    });
  }
}
