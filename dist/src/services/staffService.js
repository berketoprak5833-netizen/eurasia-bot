export class StaffService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async record(input) {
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
    async getStats(staffDiscordId, days = 30) {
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
    async getLeaderboard(days = 30, limit = 10) {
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
//# sourceMappingURL=staffService.js.map