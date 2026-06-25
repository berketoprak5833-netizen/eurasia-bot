import type { DatabaseClient } from '../database/prisma.js';
import type { AuditLogService } from './auditLogService.js';
import type { StaffService } from './staffService.js';

export class QotdService {
  public constructor(
    private readonly prisma: DatabaseClient,
    private readonly auditLogs: AuditLogService,
    private readonly staff: StaffService,
  ) {}

  public async recordPostedQuestion(input: {
    readonly channelId: string;
    readonly createdByDiscordId: string;
    readonly guildId: string;
    readonly messageId: string;
    readonly question: string;
  }): Promise<string> {
    const qotd = await this.prisma.qotdQuestion.create({
      data: {
        channelId: input.channelId,
        createdByDiscordId: input.createdByDiscordId,
        guildId: input.guildId,
        messageId: input.messageId,
        question: input.question,
      },
    });

    await Promise.all([
      this.auditLogs.record({
        action: 'QOTD_POSTED',
        actorDiscordId: input.createdByDiscordId,
        guildId: input.guildId,
        metadata: {
          messageId: input.messageId,
          qotdId: qotd.id,
        },
      }),
      this.staff.record({
        actionType: 'QOTD_POST',
        guildId: input.guildId,
        staffDiscordId: input.createdByDiscordId,
        targetId: qotd.id,
      }),
    ]);

    return qotd.id;
  }

  public async closeLatest(input: {
    readonly channelId?: string;
    readonly closedByDiscordId: string;
    readonly guildId: string;
  }): Promise<string | undefined> {
    const qotd = await this.prisma.qotdQuestion.findFirst({
      orderBy: { createdAt: 'desc' },
      where: {
        guildId: input.guildId,
        status: 'OPEN',
        ...(input.channelId ? { channelId: input.channelId } : {}),
      },
    });

    if (!qotd) {
      return undefined;
    }

    await this.prisma.qotdQuestion.update({
      data: {
        closedAt: new Date(),
        closedByDiscordId: input.closedByDiscordId,
        status: 'CLOSED',
      },
      where: { id: qotd.id },
    });

    return qotd.id;
  }

  public async listRecent(guildId: string): Promise<
    readonly {
      readonly channelId: string;
      readonly createdAt: Date;
      readonly id: string;
      readonly question: string;
      readonly status: string;
    }[]
  > {
    return this.prisma.qotdQuestion.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        channelId: true,
        createdAt: true,
        id: true,
        question: true,
        status: true,
      },
      take: 10,
      where: { guildId },
    });
  }
}
