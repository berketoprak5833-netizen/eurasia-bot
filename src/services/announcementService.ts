import { EmbedBuilder, type Client } from 'discord.js';

import type { DatabaseClient } from '../database/prisma.js';
import { isGuildTextChannel } from '../utils/discord.js';
import type { AuditLogService } from './auditLogService.js';
import type { StaffService } from './staffService.js';

export class AnnouncementService {
  private interval: NodeJS.Timeout | undefined;

  public constructor(
    private readonly prisma: DatabaseClient,
    private readonly auditLogs: AuditLogService,
    private readonly staff: StaffService,
  ) {}

  public startScheduler(client: Client): void {
    this.interval = setInterval(() => {
      void this.dispatchDueAnnouncements(client).catch(() => undefined);
    }, 30_000);
    this.interval.unref();
  }

  public stopScheduler(): void {
    if (this.interval) {
      clearInterval(this.interval);
    }
  }

  public async dispatchDueAnnouncements(client: Client): Promise<number> {
    const announcements = await this.prisma.announcement.findMany({
      take: 25,
      where: {
        scheduledFor: { lte: new Date() },
        status: 'SCHEDULED',
      },
    });

    let sent = 0;

    for (const announcement of announcements) {
      const targetGuilds = client.guilds.cache.filter((guild) => {
        if (announcement.scope === 'SERVER') {
          return guild.id === announcement.guildId;
        }

        return true;
      });

      const embed = announcement.embed
        ? EmbedBuilder.from(announcement.embed as never)
        : new EmbedBuilder()
            .setTitle(announcement.title)
            .setDescription(announcement.content)
            .setColor(0x2f80ed)
            .setTimestamp();

      for (const guild of targetGuilds.values()) {
        const systemChannel = guild.systemChannel;

        if (!isGuildTextChannel(systemChannel)) {
          continue;
        }

        await systemChannel.send({ embeds: [embed] }).catch(() => undefined);
        sent += 1;
      }

      await this.prisma.announcement.update({
        data: {
          sentAt: new Date(),
          status: sent > 0 ? 'SENT' : 'FAILED',
        },
        where: { id: announcement.id },
      });

      await Promise.all([
        this.auditLogs.record({
          action: 'ANNOUNCEMENT_SENT',
          actorDiscordId: announcement.createdByDiscordId,
          metadata: { announcementId: announcement.id, sent },
        }),
        this.staff.record({
          actionType: 'ANNOUNCEMENT',
          staffDiscordId: announcement.createdByDiscordId,
          targetId: announcement.id,
        }),
      ]);
    }

    return sent;
  }

  public async listRecent(limit = 50): Promise<
    readonly {
      readonly id: string;
      readonly title: string;
      readonly scope: string;
      readonly status: string;
      readonly scheduledFor: Date | null;
      readonly sentAt: Date | null;
      readonly createdAt: Date;
    }[]
  > {
    return this.prisma.announcement.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        createdAt: true,
        id: true,
        scheduledFor: true,
        scope: true,
        sentAt: true,
        status: true,
        title: true,
      },
      take: limit,
    });
  }
}
