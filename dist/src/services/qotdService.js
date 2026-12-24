export class QotdService {
    prisma;
    auditLogs;
    staff;
    constructor(prisma, auditLogs, staff) {
        this.prisma = prisma;
        this.auditLogs = auditLogs;
        this.staff = staff;
    }
    async recordPostedQuestion(input) {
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
    async closeLatest(input) {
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
    async listRecent(guildId) {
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
//# sourceMappingURL=qotdService.js.map