import type { GuildMember, Message } from 'discord.js';

import type { RedisClient } from '../database/redis.js';
import { lockTextChannels } from '../utils/discord.js';
import type { AuditLogService } from './auditLogService.js';
import type { StaffService } from './staffService.js';

const scamLinkPattern =
  /(discord(?:app)?\.gift|free-nitro|steamcommunity\.gift|airdrop|crypto.*bonus)/i;

export class AntiRaidService {
  public constructor(
    private readonly redis: RedisClient,
    private readonly auditLogs: AuditLogService,
    private readonly staff: StaffService,
  ) {}

  public async inspectJoin(member: GuildMember): Promise<void> {
    const guildKey = `raid:${member.guild.id}:joins`;
    const userAgeMs = Date.now() - member.user.createdTimestamp;
    const joinCount = await this.incrementWindow(guildKey, 60);
    const botJoinCount = member.user.bot
      ? await this.incrementWindow(`raid:${member.guild.id}:bot_joins`, 60)
      : 0;

    if (userAgeMs < 3 * 86_400_000 || joinCount >= 12 || botJoinCount >= 5) {
      await member
        .timeout(30 * 60_000, 'Anti-raid protection: suspicious join pattern')
        .catch(() => undefined);
    }

    if (joinCount >= 25) {
      const lockedChannels = await lockTextChannels(
        member.guild,
        'Anti-raid emergency mode: mass joins detected',
      ).catch(() => 0);

      await this.auditLogs.record({
        action: 'ANTI_RAID_TRIGGERED',
        guildId: member.guild.id,
        metadata: { joinCount, lockedChannels },
        targetDiscordId: member.id,
      });
    }
  }

  public async inspectMessage(message: Message): Promise<void> {
    if (!message.guild || message.author.bot) {
      return;
    }

    const spamCount = await this.incrementWindow(
      `raid:${message.guild.id}:spam:${message.author.id}`,
      10,
    );
    const mentionCount = message.mentions.users.size + message.mentions.roles.size;
    const hasScamLink = scamLinkPattern.test(message.content);

    if (spamCount >= 8 || mentionCount >= 8 || hasScamLink) {
      await message.delete().catch(() => undefined);

      const member = await message.guild.members.fetch(message.author.id).catch(() => undefined);
      await member
        ?.timeout(15 * 60_000, 'Anti-raid protection: spam, mention spam, or scam link')
        .catch(() => undefined);

      await Promise.all([
        this.auditLogs.record({
          action: 'ANTI_RAID_TRIGGERED',
          actorDiscordId: message.author.id,
          guildId: message.guild.id,
          metadata: {
            hasScamLink,
            mentionCount,
            spamCount,
          },
          targetDiscordId: message.author.id,
        }),
        this.staff.record({
          actionType: 'ANTI_RAID_RESPONSE',
          guildId: message.guild.id,
          metadata: { automated: true },
          staffDiscordId: 'system',
          targetId: message.author.id,
        }),
      ]);
    }
  }

  private async incrementWindow(key: string, seconds: number): Promise<number> {
    const count = await this.redis.incr(key);

    if (count === 1) {
      await this.redis.expire(key, seconds);
    }

    return count;
  }
}
