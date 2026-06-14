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
}
