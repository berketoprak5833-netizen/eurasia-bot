import type { AuditAction } from '../generated/prisma/enums.js';
import type { Prisma } from '../generated/prisma/client.js';
import type { DatabaseClient } from '../database/prisma.js';

export interface AuditLogInput {
  readonly action: AuditAction;
  readonly actorDiscordId?: string | undefined;
  readonly guildId?: string | undefined;
  readonly ipAddress?: string | undefined;
  readonly metadata?: Prisma.InputJsonValue | undefined;
  readonly targetDiscordId?: string | undefined;
  readonly userAgent?: string | undefined;
}

export class AuditLogService {
  public constructor(private readonly prisma: DatabaseClient) {}

  public async record(input: AuditLogInput): Promise<void> {
    await this.prisma.auditLog.create({
      data: {
        action: input.action,
        actorDiscordId: input.actorDiscordId ?? null,
        guildId: input.guildId ?? null,
        ipAddress: input.ipAddress ?? null,
        ...(input.metadata === undefined ? {} : { metadata: input.metadata }),
        targetDiscordId: input.targetDiscordId ?? null,
        userAgent: input.userAgent ?? null,
      },
    });
  }

  public async listRecent(input: {
    readonly action?: AuditAction;
    readonly guildId?: string;
    readonly limit?: number;
  }): Promise<
    readonly {
      readonly action: AuditAction;
      readonly actorDiscordId: string | null;
      readonly createdAt: Date;
      readonly guildId: string | null;
      readonly id: string;
      readonly targetDiscordId: string | null;
    }[]
  > {
    return this.prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        action: true,
        actorDiscordId: true,
        createdAt: true,
        guildId: true,
        id: true,
        targetDiscordId: true,
      },
      take: Math.min(Math.max(input.limit ?? 10, 1), 20),
      where: {
        ...(input.action ? { action: input.action } : {}),
        ...(input.guildId ? { guildId: input.guildId } : {}),
      },
    });
  }
}
