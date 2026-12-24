import { hasRequiredNetworkRole, roleWeights } from '../security/permissions.js';
export class RoleSyncService {
    prisma;
    auditLogs;
    ownerIds;
    constructor(prisma, auditLogs, ownerIds) {
        this.prisma = prisma;
        this.auditLogs = auditLogs;
        this.ownerIds = ownerIds;
    }
    async resolveMemberRole(member) {
        if (this.ownerIds.includes(member.id)) {
            return 'NETWORK_OWNER';
        }
        const roleIds = [...member.roles.cache.keys()];
        const mappings = await this.prisma.roleSyncMapping.findMany({
            where: {
                guildId: member.guild.id,
                roleId: { in: roleIds },
            },
        });
        return mappings
            .map((mapping) => mapping.level)
            .sort((a, b) => roleWeights[b] - roleWeights[a])[0];
    }
    async assertMemberRole(member, required) {
        return hasRequiredNetworkRole(await this.resolveMemberRole(member), required);
    }
    async setRoleMapping(input) {
        await this.prisma.roleSyncMapping.upsert({
            create: {
                guildId: input.guildId,
                level: input.level,
                roleId: input.roleId,
            },
            update: {
                level: input.level,
            },
            where: {
                guildId_roleId: {
                    guildId: input.guildId,
                    roleId: input.roleId,
                },
            },
        });
        await this.auditLogs.record({
            action: 'STAFF_ROLE_CONFIGURED',
            actorDiscordId: input.configuredByDiscordId,
            guildId: input.guildId,
            metadata: {
                level: input.level,
                roleId: input.roleId,
            },
        });
    }
    async removeRoleMapping(input) {
        const result = await this.prisma.roleSyncMapping.deleteMany({
            where: {
                guildId: input.guildId,
                roleId: input.roleId,
            },
        });
        if (result.count > 0) {
            await this.auditLogs.record({
                action: 'STAFF_ROLE_CONFIGURED',
                actorDiscordId: input.configuredByDiscordId,
                guildId: input.guildId,
                metadata: {
                    removed: true,
                    roleId: input.roleId,
                },
            });
        }
        return result.count > 0;
    }
    async listRoleMappings(guildId) {
        return this.prisma.roleSyncMapping.findMany({
            orderBy: [{ level: 'asc' }, { createdAt: 'asc' }],
            select: {
                level: true,
                roleId: true,
            },
            where: { guildId },
        });
    }
    async getGuildStaffRoleIds(guildId) {
        const mappings = await this.prisma.roleSyncMapping.findMany({
            select: { roleId: true },
            where: { guildId },
        });
        return mappings.map((mapping) => mapping.roleId);
    }
    async syncStaffRole(input) {
        const mappings = await this.prisma.roleSyncMapping.findMany({
            where: { level: input.level },
        });
        let synced = 0;
        for (const mapping of mappings) {
            const guild = await input.client.guilds.fetch(mapping.guildId).catch(() => undefined);
            const member = await guild?.members.fetch(input.userDiscordId).catch(() => undefined);
            if (!member || member.roles.cache.has(mapping.roleId)) {
                continue;
            }
            await member.roles.add(mapping.roleId, `Global role sync: ${input.level}`);
            synced += 1;
        }
        await this.auditLogs.record({
            action: 'ROLE_SYNCED',
            actorDiscordId: input.userDiscordId,
            guildId: input.sourceGuildId,
            metadata: { level: input.level, synced },
            targetDiscordId: input.userDiscordId,
        });
        return synced;
    }
}
//# sourceMappingURL=roleSyncService.js.map