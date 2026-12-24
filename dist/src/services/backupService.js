export class BackupService {
    prisma;
    auditLogs;
    constructor(prisma, auditLogs) {
        this.prisma = prisma;
        this.auditLogs = auditLogs;
    }
    async createBackup(input) {
        const channels = input.guild.channels.cache.map((channel) => ({
            id: channel.id,
            name: channel.name,
            parentId: channel.parentId,
            position: 'position' in channel ? channel.position : 0,
            type: channel.type,
        }));
        const roles = input.guild.roles.cache.map((role) => ({
            color: role.color,
            hoist: role.hoist,
            id: role.id,
            name: role.name,
            permissions: role.permissions.bitfield.toString(),
            position: role.position,
        }));
        const emojis = input.guild.emojis.cache.map((emoji) => ({
            animated: emoji.animated ?? false,
            id: emoji.id,
            name: emoji.name,
            url: emoji.url,
        }));
        const backup = await this.prisma.backup.create({
            data: {
                channels,
                createdByDiscordId: input.createdByDiscordId,
                emojis,
                guildId: input.guild.id,
                permissions: roles.map((role) => ({
                    permissions: role.permissions,
                    roleId: role.id,
                })),
                roles,
                settings: {
                    afkChannelId: input.guild.afkChannelId,
                    defaultMessageNotifications: input.guild.defaultMessageNotifications,
                    explicitContentFilter: input.guild.explicitContentFilter,
                    name: input.guild.name,
                    verificationLevel: input.guild.verificationLevel,
                },
            },
        });
        await this.auditLogs.record({
            action: 'SERVER_BACKUP_CREATED',
            actorDiscordId: input.createdByDiscordId,
            guildId: input.guild.id,
            metadata: { backupId: backup.id },
        });
        return backup.id;
    }
}
//# sourceMappingURL=backupService.js.map