import { AuditLogEvent } from 'discord.js';
const protectedActions = new Set([
    AuditLogEvent.ChannelCreate,
    AuditLogEvent.ChannelDelete,
    AuditLogEvent.RoleCreate,
    AuditLogEvent.RoleDelete,
    AuditLogEvent.RoleUpdate,
    AuditLogEvent.WebhookCreate,
    AuditLogEvent.WebhookDelete,
    AuditLogEvent.MemberRoleUpdate,
]);
export class AntiNukeService {
    redis;
    auditLogs;
    staff;
    logChannels;
    constructor(redis, auditLogs, staff, logChannels) {
        this.redis = redis;
        this.auditLogs = auditLogs;
        this.staff = staff;
        this.logChannels = logChannels;
    }
    async inspectAuditLog(entry, guild) {
        if (!protectedActions.has(entry.action) || !entry.executorId) {
            return;
        }
        const key = `nuke:${guild.id}:${entry.executorId}:${entry.action}`;
        const count = await this.redis.incr(key);
        if (count === 1) {
            await this.redis.expire(key, 60);
        }
        if (count < 4) {
            return;
        }
        const member = await guild.members.fetch(entry.executorId).catch(() => undefined);
        if (member && member.bannable) {
            await member.ban({ reason: `Anti-nuke protection: ${entry.action} threshold exceeded` });
        }
        else if (member?.manageable) {
            await member.roles.set([], 'Anti-nuke protection: permission abuse threshold exceeded');
        }
        await Promise.all([
            this.auditLogs.record({
                action: 'ANTI_NUKE_TRIGGERED',
                actorDiscordId: entry.executorId,
                guildId: guild.id,
                metadata: { auditAction: entry.action, count },
                targetDiscordId: entry.targetId ?? undefined,
            }),
            this.staff.record({
                actionType: 'ANTI_NUKE_RESPONSE',
                guildId: guild.id,
                metadata: { automated: true, auditAction: entry.action },
                staffDiscordId: 'system',
                targetId: entry.executorId,
            }),
            this.logChannels.sendLog(guild, 'security', {
                color: 0xeb5757,
                description: `<@${entry.executorId}> triggered anti-nuke protection.`,
                fields: [
                    { name: 'Audit action', value: String(entry.action), inline: true },
                    { name: 'Count', value: String(count), inline: true },
                    { name: 'Target', value: entry.targetId ? `\`${entry.targetId}\`` : 'unknown' },
                ],
                title: 'Anti-nuke action',
            }),
        ]);
    }
}
//# sourceMappingURL=antiNukeService.js.map