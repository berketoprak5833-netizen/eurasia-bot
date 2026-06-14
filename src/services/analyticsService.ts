import type { Client, Guild, GuildMember, PartialGuildMember } from 'discord.js';

import type { DatabaseClient } from '../database/prisma.js';

export class AnalyticsService {
  public constructor(private readonly prisma: DatabaseClient) {}

  public async registerGuild(guild: Guild, mainGuildId: string | undefined): Promise<void> {
    await this.prisma.server.upsert({
      create: {
        guildId: guild.id,
        isMain: mainGuildId === guild.id,
        joinedAt: guild.joinedAt,
        name: guild.name,
        ownerId: guild.ownerId,
      },
      update: {
        isActive: true,
        isMain: mainGuildId === guild.id,
        joinedAt: guild.joinedAt,
        leftAt: null,
        name: guild.name,
        ownerId: guild.ownerId,
      },
      where: { guildId: guild.id },
    });
  }

  public async recordJoin(member: GuildMember, countryCode?: string): Promise<void> {
    await Promise.all([
      this.prisma.user.upsert({
        create: {
          avatarUrl: member.user.displayAvatarURL(),
          countryCode: countryCode ?? null,
          discordId: member.id,
          displayName: member.displayName,
          username: member.user.username,
        },
        update: {
          avatarUrl: member.user.displayAvatarURL(),
          countryCode: countryCode ?? null,
          displayName: member.displayName,
          lastSeenAt: new Date(),
          username: member.user.username,
        },
        where: { discordId: member.id },
      }),
      this.prisma.analyticsEvent.create({
        data: {
          countryCode: countryCode ?? null,
          discordId: member.id,
          eventType: 'member_join',
          guildId: member.guild.id,
          metadata: { accountCreatedAt: member.user.createdAt.toISOString() },
        },
      }),
    ]);
  }

  public async recordLeave(member: GuildMember | PartialGuildMember): Promise<void> {
    await this.prisma.analyticsEvent.create({
      data: {
        countryCode: null,
        discordId: member.id,
        eventType: 'member_leave',
        guildId: member.guild.id,
      },
    });
  }

  public async captureSnapshot(guild: Guild, countryCode?: string): Promise<void> {
    await this.prisma.analyticsSnapshot.create({
      data: {
        countryCode: countryCode ?? null,
        guildId: guild.id,
        memberCount: guild.memberCount,
      },
    });
  }

  public async getCountryStats(countryCode?: string): Promise<{
    readonly servers: number;
    readonly members: number;
    readonly joins7d: number;
    readonly leaves7d: number;
  }> {
    const since = new Date(Date.now() - 7 * 86_400_000);
    const countryFilter = countryCode ? { countryCode } : {};
    const [servers, snapshot, joins7d, leaves7d] = await Promise.all([
      this.prisma.server.count({
        where: countryCode ? { countryCode, isActive: true } : { isActive: true },
      }),
      this.prisma.analyticsSnapshot.aggregate({
        _sum: { memberCount: true },
        where: countryFilter,
      }),
      this.prisma.analyticsEvent.count({
        where: {
          ...countryFilter,
          eventType: 'member_join',
          occurredAt: { gte: since },
        },
      }),
      this.prisma.analyticsEvent.count({
        where: {
          ...countryFilter,
          eventType: 'member_leave',
          occurredAt: { gte: since },
        },
      }),
    ]);

    return {
      joins7d,
      leaves7d,
      members: snapshot._sum?.memberCount ?? 0,
      servers,
    };
  }

  public async findMissingMembers(
    client: Client,
    countryGuildId: string,
    mainGuildId: string,
  ): Promise<string[]> {
    const [countryGuild, mainGuild] = await Promise.all([
      client.guilds.fetch(countryGuildId),
      client.guilds.fetch(mainGuildId),
    ]);

    const [countryMembers, mainMembers] = await Promise.all([
      countryGuild.members.fetch(),
      mainGuild.members.fetch(),
    ]);

    return countryMembers
      .filter((member) => !member.user.bot && !mainMembers.has(member.id))
      .map((member) => member.id);
  }

  public async getNetworkStats(client: Client): Promise<{
    readonly guilds: number;
    readonly membersApproximate: number;
    readonly activeGlobalBans: number;
    readonly openTickets: number;
  }> {
    const [activeGlobalBans, openTickets] = await Promise.all([
      this.prisma.globalBan.count({ where: { status: 'ACTIVE' } }),
      this.prisma.ticket.count({ where: { status: { in: ['OPEN', 'CLAIMED'] } } }),
    ]);

    return {
      activeGlobalBans,
      guilds: client.guilds.cache.size,
      membersApproximate: client.guilds.cache.reduce(
        (total, guild) => total + guild.memberCount,
        0,
      ),
      openTickets,
    };
  }
}
