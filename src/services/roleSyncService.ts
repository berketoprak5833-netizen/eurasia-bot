import type { Client, GuildMember } from 'discord.js';

import type { RoleLevel } from '../generated/prisma/enums.js';
import type { DatabaseClient } from '../database/prisma.js';
import { hasRequiredNetworkRole, type NetworkRole, roleWeights } from '../security/permissions.js';
import type { AuditLogService } from './auditLogService.js';

export class RoleSyncService {
  public constructor(
    private readonly prisma: DatabaseClient,
    private readonly auditLogs: AuditLogService,
    private readonly ownerIds: readonly string[],
  ) {}

  public async resolveMemberRole(member: GuildMember): Promise<NetworkRole | undefined> {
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

  public async assertMemberRole(member: GuildMember, required: NetworkRole): Promise<boolean> {
    return hasRequiredNetworkRole(await this.resolveMemberRole(member), required);
  }

  public async syncStaffRole(input: {
    readonly client: Client;
    readonly level: RoleLevel;
    readonly sourceGuildId: string;
    readonly userDiscordId: string;
  }): Promise<number> {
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
