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
    const resolvedCountryCode = countryCode ?? (await this.getServerCountryCode(member.guild.id));

    await Promise.all([
      this.prisma.user.upsert({
        create: {
          avatarUrl: member.user.displayAvatarURL(),
          countryCode: resolvedCountryCode ?? null,
          discordId: member.id,
          displayName: member.displayName,
          username: member.user.username,
        },
        update: {
          avatarUrl: member.user.displayAvatarURL(),
          countryCode: resolvedCountryCode ?? null,
          displayName: member.displayName,
          lastSeenAt: new Date(),
          username: member.user.username,
        },
        where: { discordId: member.id },
      }),
      this.prisma.analyticsEvent.create({
        data: {
          countryCode: resolvedCountryCode ?? null,
          discordId: member.id,
          eventType: 'member_join',
          guildId: member.guild.id,
          metadata: { accountCreatedAt: member.user.createdAt.toISOString() },
        },
      }),
    ]);
  }

  public async recordLeave(member: GuildMember | PartialGuildMember): Promise<void> {
    const resolvedCountryCode = await this.getServerCountryCode(member.guild.id);

    await this.prisma.analyticsEvent.create({
      data: {
        countryCode: resolvedCountryCode ?? null,
        discordId: member.id,
        eventType: 'member_leave',
        guildId: member.guild.id,
      },
    });
  }

  public async captureSnapshot(guild: Guild, countryCode?: string): Promise<void> {
    const resolvedCountryCode = countryCode ?? (await this.getServerCountryCode(guild.id));

    await this.prisma.analyticsSnapshot.create({
      data: {
        countryCode: resolvedCountryCode ?? null,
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
    const [servers, joins7d, leaves7d] = await Promise.all([
      this.prisma.server.findMany({
        select: { guildId: true },
        where: countryCode ? { countryCode, isActive: true } : { isActive: true },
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
    const latestSnapshots = await Promise.all(
      servers.map((server) =>
        this.prisma.analyticsSnapshot.findFirst({
          orderBy: { capturedAt: 'desc' },
          select: { memberCount: true },
          where: { guildId: server.guildId },
        }),
      ),
    );
    const members = latestSnapshots.reduce(
      (total, snapshot) => total + (snapshot?.memberCount ?? 0),
      0,
    );

    return {
      joins7d,
      leaves7d,
      members,
      servers: servers.length,
    };
  }

  public async setCountryServerProfile(input: {
    readonly countryCode: string;
    readonly countryName: string;
    readonly displayName: string;
    readonly guildId: string;
    readonly guildName?: string;
    readonly isMain?: boolean;
  }): Promise<void> {
    await this.prisma.server.upsert({
      create: {
        countryCode: input.countryCode,
        countryName: input.countryName,
        displayName: input.displayName,
        guildId: input.guildId,
        isMain: input.isMain ?? false,
        name: input.guildName ?? input.displayName,
      },
      update: {
        countryCode: input.countryCode,
        countryName: input.countryName,
        displayName: input.displayName,
        ...(input.guildName ? { name: input.guildName } : {}),
        ...(input.isMain === undefined ? {} : { isMain: input.isMain }),
      },
      where: { guildId: input.guildId },
    });
  }

  public async setManagementServer(input: {
    readonly guildId: string;
    readonly guildName?: string;
    readonly isManagement: boolean;
  }): Promise<void> {
    await this.prisma.server.upsert({
      create: {
        guildId: input.guildId,
        isManagement: input.isManagement,
        name: input.guildName ?? input.guildId,
      },
      update: {
        isManagement: input.isManagement,
        ...(input.guildName ? { name: input.guildName } : {}),
      },
      where: { guildId: input.guildId },
    });
  }

  public async isManagementServer(guildId: string): Promise<boolean> {
    const server = await this.prisma.server.findUnique({
      select: {
        isManagement: true,
      },
      where: { guildId },
    });

    return Boolean(server?.isManagement);
  }

  public async listManagementServers(): Promise<
    readonly {
      readonly displayName: string;
      readonly guildId: string;
      readonly name: string;
    }[]
  > {
    const servers = await this.prisma.server.findMany({
      orderBy: { name: 'asc' },
      select: {
        displayName: true,
        guildId: true,
        name: true,
      },
      where: {
        isActive: true,
        isManagement: true,
      },
    });

    return servers.map((server) => ({
      displayName: server.displayName ?? server.name,
      guildId: server.guildId,
      name: server.name,
    }));
  }

  public async clearCountryServerProfile(input: { readonly guildId: string }): Promise<void> {
    await this.prisma.server.updateMany({
      data: {
        countryCode: null,
        countryName: null,
        displayName: null,
      },
      where: { guildId: input.guildId },
    });
  }

  public async getServerCountryCode(guildId: string): Promise<string | undefined> {
    const server = await this.prisma.server.findUnique({
      select: { countryCode: true },
      where: { guildId },
    });

    return server?.countryCode ?? undefined;
  }

  public async findCountryServerByCode(countryCode: string): Promise<
    | {
        readonly countryCode: string;
        readonly countryName: string | null;
        readonly displayName: string;
        readonly guildId: string;
      }
    | undefined
  > {
    const server = await this.prisma.server.findFirst({
      orderBy: { name: 'asc' },
      select: {
        countryCode: true,
        countryName: true,
        displayName: true,
        guildId: true,
        name: true,
      },
      where: {
        countryCode,
        isActive: true,
      },
    });

    if (!server) {
      return undefined;
    }

    return {
      countryCode: server.countryCode ?? countryCode,
      countryName: server.countryName,
      displayName: server.displayName ?? server.name,
      guildId: server.guildId,
    };
  }

  public async listCountryServers(): Promise<
    readonly {
      readonly countryCode: string | null;
      readonly countryName: string | null;
      readonly displayName: string;
      readonly guildId: string;
      readonly isMain: boolean;
      readonly memberCount: number | null;
      readonly discordName: string;
    }[]
  > {
    const servers = await this.prisma.server.findMany({
      orderBy: [{ countryCode: 'asc' }, { name: 'asc' }],
      select: {
        countryCode: true,
        countryName: true,
        displayName: true,
        guildId: true,
        isMain: true,
        name: true,
      },
      where: { isActive: true },
    });

    const latestSnapshots = await Promise.all(
      servers.map((server) =>
        this.prisma.analyticsSnapshot.findFirst({
          orderBy: { capturedAt: 'desc' },
          select: {
            guildId: true,
            memberCount: true,
          },
          where: { guildId: server.guildId },
        }),
      ),
    );
    const memberCounts = new Map(
      latestSnapshots
        .filter((snapshot): snapshot is NonNullable<typeof snapshot> => Boolean(snapshot))
        .map((snapshot) => [snapshot.guildId, snapshot.memberCount]),
    );

    return servers.map((server) => ({
      countryCode: server.countryCode,
      countryName: server.countryName,
      displayName: server.displayName ?? server.name,
      guildId: server.guildId,
      isMain: server.isMain,
      memberCount: memberCounts.get(server.guildId) ?? null,
      discordName: server.name,
    }));
  }

  public async findMissingMembers(
    client: Client,
    countryGuildId: string,
    mainGuildId: string,
  ): Promise<string[]> {
    const detailed = await this.findMissingMembersDetailed(client, countryGuildId, mainGuildId);

    return detailed.map((member) => member.discordId);
  }

  public async findMissingMembersDetailed(
    client: Client,
    countryGuildId: string,
    mainGuildId: string,
  ): Promise<
    readonly {
      readonly accountCreatedAt: Date;
      readonly countryJoinedAt: Date | null;
      readonly discordId: string;
      readonly displayName: string;
      readonly username: string;
    }[]
  > {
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
      .map((member) => ({
        accountCreatedAt: member.user.createdAt,
        countryJoinedAt: member.joinedAt,
        discordId: member.id,
        displayName: member.displayName,
        username: member.user.username,
      }))
      .sort((a, b) => {
        const joinedDelta =
          (a.countryJoinedAt?.getTime() ?? Number.MAX_SAFE_INTEGER) -
          (b.countryJoinedAt?.getTime() ?? Number.MAX_SAFE_INTEGER);

        return joinedDelta !== 0
          ? joinedDelta
          : a.accountCreatedAt.getTime() - b.accountCreatedAt.getTime();
      });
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
