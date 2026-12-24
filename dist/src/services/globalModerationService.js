import { addDurationToNow } from '../utils/duration.js';
export class GlobalModerationService {
    prisma;
    auditLogs;
    staff;
    constructor(prisma, auditLogs, staff) {
        this.prisma = prisma;
        this.auditLogs = auditLogs;
        this.staff = staff;
    }
    async globalBan(input) {
        await this.ensureUser(input.targetDiscordId);
        const ban = await this.prisma.globalBan.create({
            data: {
                expiresAt: input.durationMs ? addDurationToNow(input.durationMs) : null,
                moderatorDiscordId: input.moderatorDiscordId,
                reason: input.reason,
                sourceGuildId: input.sourceGuildId ?? null,
                targetDiscordId: input.targetDiscordId,
            },
        });
        let enforcedGuilds = 0;
        for (const guild of input.client.guilds.cache.values()) {
            await guild.bans
                .create(input.targetDiscordId, { reason: `[Global ban] ${input.reason}` })
                .then(() => {
                enforcedGuilds += 1;
            })
                .catch(() => undefined);
        }
        await Promise.all([
            this.auditLogs.record({
                action: 'GLOBAL_BAN_CREATED',
                actorDiscordId: input.moderatorDiscordId,
                guildId: input.sourceGuildId,
                metadata: { banId: ban.id, enforcedGuilds },
                targetDiscordId: input.targetDiscordId,
            }),
            this.staff.record({
                actionType: 'GLOBAL_BAN',
                guildId: input.sourceGuildId,
                staffDiscordId: input.moderatorDiscordId,
                targetId: input.targetDiscordId,
            }),
        ]);
        return { id: ban.id, enforcedGuilds };
    }
    async globalUnban(input) {
        await this.prisma.globalBan.updateMany({
            data: {
                liftedAt: new Date(),
                liftedByDiscordId: input.moderatorDiscordId,
                status: 'LIFTED',
            },
            where: {
                status: 'ACTIVE',
                targetDiscordId: input.targetDiscordId,
            },
        });
        let unenforcedGuilds = 0;
        for (const guild of input.client.guilds.cache.values()) {
            await guild.bans
                .remove(input.targetDiscordId, `[Global unban] ${input.reason}`)
                .then(() => {
                unenforcedGuilds += 1;
            })
                .catch(() => undefined);
        }
        await Promise.all([
            this.auditLogs.record({
                action: 'GLOBAL_BAN_LIFTED',
                actorDiscordId: input.moderatorDiscordId,
                guildId: input.sourceGuildId,
                metadata: { unenforcedGuilds },
                targetDiscordId: input.targetDiscordId,
            }),
            this.staff.record({
                actionType: 'GLOBAL_UNBAN',
                guildId: input.sourceGuildId,
                staffDiscordId: input.moderatorDiscordId,
                targetId: input.targetDiscordId,
            }),
        ]);
        return unenforcedGuilds;
    }
    async globalMute(input) {
        await this.ensureUser(input.targetDiscordId);
        const mute = await this.prisma.globalMute.create({
            data: {
                expiresAt: addDurationToNow(input.durationMs),
                moderatorDiscordId: input.moderatorDiscordId,
                reason: input.reason,
                sourceGuildId: input.sourceGuildId ?? null,
                targetDiscordId: input.targetDiscordId,
            },
        });
        let enforcedGuilds = 0;
        for (const guild of input.client.guilds.cache.values()) {
            const member = await guild.members.fetch(input.targetDiscordId).catch(() => undefined);
            if (!member) {
                continue;
            }
            await member
                .timeout(input.durationMs, `[Global mute] ${input.reason}`)
                .then(() => {
                enforcedGuilds += 1;
            })
                .catch(() => undefined);
        }
        await Promise.all([
            this.auditLogs.record({
                action: 'GLOBAL_MUTE_CREATED',
                actorDiscordId: input.moderatorDiscordId,
                guildId: input.sourceGuildId,
                metadata: { enforcedGuilds, muteId: mute.id },
                targetDiscordId: input.targetDiscordId,
            }),
            this.staff.record({
                actionType: 'GLOBAL_MUTE',
                guildId: input.sourceGuildId,
                staffDiscordId: input.moderatorDiscordId,
                targetId: input.targetDiscordId,
            }),
        ]);
        return { id: mute.id, enforcedGuilds };
    }
    async warn(input) {
        await this.ensureUser(input.targetDiscordId);
        const warning = await this.prisma.warning.create({
            data: {
                guildId: input.guildId ?? null,
                moderatorDiscordId: input.moderatorDiscordId,
                reason: input.reason,
                targetDiscordId: input.targetDiscordId,
                weight: input.weight ?? 1,
            },
        });
        await Promise.all([
            this.auditLogs.record({
                action: 'WARNING_CREATED',
                actorDiscordId: input.moderatorDiscordId,
                guildId: input.guildId,
                metadata: { warningId: warning.id },
                targetDiscordId: input.targetDiscordId,
            }),
            this.staff.record({
                actionType: 'WARNING',
                guildId: input.guildId,
                staffDiscordId: input.moderatorDiscordId,
                targetId: input.targetDiscordId,
            }),
        ]);
        return warning.id;
    }
    async addModeratorNote(input) {
        const note = await this.prisma.moderatorNote.create({
            data: {
                authorDiscordId: input.authorDiscordId,
                guildId: input.guildId ?? null,
                note: input.note,
                targetDiscordId: input.targetDiscordId,
            },
        });
        return note.id;
    }
    async lookup(targetDiscordId) {
        const [activeBans, activeMutes, activeBlacklistEntries, warnings, notes] = await Promise.all([
            this.prisma.globalBan.count({ where: { status: 'ACTIVE', targetDiscordId } }),
            this.prisma.globalMute.count({ where: { status: 'ACTIVE', targetDiscordId } }),
            this.prisma.globalBlacklist.count({ where: { active: true, targetDiscordId } }),
            this.prisma.warning.findMany({
                orderBy: { createdAt: 'desc' },
                take: 10,
                where: { targetDiscordId },
            }),
            this.prisma.moderatorNote.findMany({
                orderBy: { createdAt: 'desc' },
                take: 10,
                where: { targetDiscordId },
            }),
        ]);
        return {
            activeBans,
            activeBlacklistEntries,
            activeMutes,
            notes,
            warnings,
        };
    }
    async listActiveBans(limit = 100) {
        return this.prisma.globalBan.findMany({
            orderBy: { createdAt: 'desc' },
            select: {
                createdAt: true,
                id: true,
                moderatorDiscordId: true,
                reason: true,
                sourceGuildId: true,
                targetDiscordId: true,
            },
            take: limit,
            where: { status: 'ACTIVE' },
        });
    }
    async ensureUser(discordId) {
        await this.prisma.user.upsert({
            create: { discordId },
            update: { lastSeenAt: new Date() },
            where: { discordId },
        });
    }
}
//# sourceMappingURL=globalModerationService.js.map