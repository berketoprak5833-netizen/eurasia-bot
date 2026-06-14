import type { StaffActionType } from '../generated/prisma/enums.js';
import type { Prisma } from '../generated/prisma/client.js';
import type { DatabaseClient } from '../database/prisma.js';

export interface StaffActivityInput {
  readonly actionType: StaffActionType;
  readonly guildId?: string | undefined;
  readonly metadata?: Prisma.InputJsonValue | undefined;
  readonly points?: number;
  readonly staffDiscordId: string;
  readonly targetId?: string | undefined;
}

export class StaffService {
  public constructor(private readonly prisma: DatabaseClient) {}

  public async record(input: StaffActivityInput): Promise<void> {
    await this.prisma.staffActivity.create({
      data: {
        actionType: input.actionType,
        guildId: input.guildId ?? null,
        ...(input.metadata === undefined ? {} : { metadata: input.metadata }),
        points: input.points ?? 1,
        staffDiscordId: input.staffDiscordId,
        targetId: input.targetId ?? null,
      },
    });
  }

  public async getStats(
    staffDiscordId: string,
    days = 30,
  ): Promise<{
    readonly actions: number;
    readonly points: number;
    readonly byType: readonly { readonly actionType: string; readonly count: number }[];
  }> {
    const since = new Date(Date.now() - days * 86_400_000);
    const [summary, grouped] = await Promise.all([
      this.prisma.staffActivity.aggregate({
        _count: true,
        _sum: { points: true },
        where: { createdAt: { gte: since }, staffDiscordId },
      }),
      this.prisma.staffActivity.groupBy({
        by: ['actionType'],
        _count: true,
        where: { createdAt: { gte: since }, staffDiscordId },
      }),
    ]);

    return {
      actions: summary._count,
      points: summary._sum.points ?? 0,
      byType: grouped.map((entry) => ({
        actionType: entry.actionType,
        count: entry._count,
      })),
    };
  }

  public async getLeaderboard(
    days = 30,
    limit = 10,
  ): Promise<
    readonly {
      readonly staffDiscordId: string;
      readonly actions: number;
      readonly points: number;
    }[]
  > {
    const since = new Date(Date.now() - days * 86_400_000);
    const rows = await this.prisma.staffActivity.groupBy({
      by: ['staffDiscordId'],
      _count: true,
      _sum: { points: true },
      orderBy: { _sum: { points: 'desc' } },
      take: limit,
      where: { createdAt: { gte: since } },
    });

    return rows.map((row) => ({
      actions: row._count,
      points: row._sum.points ?? 0,
      staffDiscordId: row.staffDiscordId,
    }));
  }
}
