export class AuditLogService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async record(input) {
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
    async listRecent(input) {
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
//# sourceMappingURL=auditLogService.js.map