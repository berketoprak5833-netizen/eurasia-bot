import type { RobloxActionType } from '../generated/prisma/enums.js';
import type { AppConfig } from '../config/index.js';
import type { DatabaseClient } from '../database/prisma.js';
import type { AuditLogService } from './auditLogService.js';
import type { StaffService } from './staffService.js';

const robloxUsersUrl = 'https://users.roblox.com/v1';
const robloxGroupsUrl = 'https://groups.roblox.com/v1';

export class RobloxService {
  private csrfToken: string | undefined;

  public constructor(
    private readonly config: AppConfig['roblox'],
    private readonly prisma: DatabaseClient,
    private readonly auditLogs: AuditLogService,
    private readonly staff: StaffService,
  ) {}

  public async createVerificationChallenge(input: {
    readonly discordId: string;
    readonly guildId: string;
    readonly username: string;
  }): Promise<{
    readonly code: string;
    readonly expiresAt: Date;
    readonly id: string;
    readonly robloxUserId: string;
    readonly robloxUsername: string;
  }> {
    const robloxUser = await this.lookupUser(input.username);
    const code = `EURASIA-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const expiresAt = new Date(Date.now() + 60 * 60_000);

    const challenge = await this.prisma.robloxVerificationChallenge.create({
      data: {
        code,
        discordId: input.discordId,
        expiresAt,
        guildId: input.guildId,
        robloxUserId: robloxUser.id,
        robloxUsername: robloxUser.name,
      },
    });

    return {
      code,
      expiresAt,
      id: challenge.id,
      robloxUserId: robloxUser.id,
      robloxUsername: robloxUser.name,
    };
  }

  public async confirmVerification(input: {
    readonly discordId: string;
    readonly guildId: string;
  }): Promise<
    | {
        readonly robloxUserId: string;
        readonly robloxUsername: string;
      }
    | undefined
  > {
    const challenge = await this.prisma.robloxVerificationChallenge.findFirst({
      orderBy: { createdAt: 'desc' },
      where: {
        discordId: input.discordId,
        guildId: input.guildId,
        status: 'PENDING',
      },
    });

    if (!challenge || challenge.expiresAt.getTime() < Date.now()) {
      if (challenge) {
        await this.prisma.robloxVerificationChallenge.update({
          data: { status: 'EXPIRED' },
          where: { id: challenge.id },
        });
      }

      return undefined;
    }

    const profile = await this.getUserProfile(challenge.robloxUserId);

    if (!profile.description.includes(challenge.code)) {
      return undefined;
    }

    await Promise.all([
      this.prisma.robloxAccountLink.upsert({
        create: {
          discordId: input.discordId,
          robloxUserId: challenge.robloxUserId,
          robloxUsername: challenge.robloxUsername,
        },
        update: {
          robloxUserId: challenge.robloxUserId,
          robloxUsername: challenge.robloxUsername,
          verifiedAt: new Date(),
        },
        where: { discordId: input.discordId },
      }),
      this.prisma.robloxVerificationChallenge.update({
        data: {
          completedAt: new Date(),
          status: 'VERIFIED',
        },
        where: { id: challenge.id },
      }),
      this.auditLogs.record({
        action: 'ROBLOX_ACCOUNT_LINKED',
        actorDiscordId: input.discordId,
        guildId: input.guildId,
        metadata: {
          robloxUserId: challenge.robloxUserId,
          robloxUsername: challenge.robloxUsername,
        },
        targetDiscordId: input.discordId,
      }),
    ]);

    return {
      robloxUserId: challenge.robloxUserId,
      robloxUsername: challenge.robloxUsername,
    };
  }

  public async getLinkedAccount(discordId: string): Promise<
    | {
        readonly robloxUserId: string;
        readonly robloxUsername: string;
      }
    | undefined
  > {
    const link = await this.prisma.robloxAccountLink.findUnique({
      where: { discordId },
    });

    return link
      ? {
          robloxUserId: link.robloxUserId,
          robloxUsername: link.robloxUsername,
        }
      : undefined;
  }

  public async bindGroup(input: {
    readonly createdByDiscordId: string;
    readonly groupId: string;
    readonly guildId: string;
  }): Promise<{ readonly groupName: string | undefined }> {
    const group = await this.getGroup(input.groupId).catch(() => undefined);

    await this.prisma.robloxGroupBinding.upsert({
      create: {
        createdByDiscordId: input.createdByDiscordId,
        groupId: input.groupId,
        groupName: group?.name ?? null,
        guildId: input.guildId,
      },
      update: {
        groupName: group?.name ?? null,
      },
      where: {
        guildId_groupId: {
          groupId: input.groupId,
          guildId: input.guildId,
        },
      },
    });

    await this.auditLogs.record({
      action: 'ROBLOX_GROUP_BOUND',
      actorDiscordId: input.createdByDiscordId,
      guildId: input.guildId,
      metadata: {
        groupId: input.groupId,
        groupName: group?.name,
      },
    });

    return { groupName: group?.name };
  }

  public async performGroupAction(input: {
    readonly actionType: RobloxActionType;
    readonly guildId: string;
    readonly groupId: string;
    readonly moderatorDiscordId: string;
    readonly reason?: string;
    readonly roleId?: string;
    readonly targetDiscordId?: string;
    readonly robloxUserId: string;
  }): Promise<{ readonly completed: boolean; readonly message: string }> {
    const action = await this.prisma.robloxModerationAction.create({
      data: {
        actionType: input.actionType,
        groupId: input.groupId,
        guildId: input.guildId,
        moderatorDiscordId: input.moderatorDiscordId,
        reason: input.reason ?? null,
        robloxUserId: input.robloxUserId,
        targetDiscordId: input.targetDiscordId ?? null,
      },
    });

    if (!this.config.cookie) {
      const message = 'ROBLOX_COOKIE is not configured, so the action was recorded but not sent.';
      await this.markActionFailed(action.id, message);
      return { completed: false, message };
    }

    try {
      if (input.actionType === 'KICK') {
        await this.authenticatedRobloxFetch(
          `${robloxGroupsUrl}/groups/${input.groupId}/users/${input.robloxUserId}`,
          { method: 'DELETE' },
        );
      } else {
        if (!input.roleId) {
          throw new Error('Demote requires a Roblox role ID to move the member into.');
        }

        await this.authenticatedRobloxFetch(
          `${robloxGroupsUrl}/groups/${input.groupId}/users/${input.robloxUserId}`,
          {
            body: JSON.stringify({ roleId: Number(input.roleId) }),
            headers: { 'Content-Type': 'application/json' },
            method: 'PATCH',
          },
        );
      }

      await this.prisma.robloxModerationAction.update({
        data: {
          completedAt: new Date(),
          status: 'COMPLETED',
        },
        where: { id: action.id },
      });

      await Promise.all([
        this.auditLogs.record({
          action: 'ROBLOX_GROUP_ACTION',
          actorDiscordId: input.moderatorDiscordId,
          guildId: input.guildId,
          metadata: {
            actionType: input.actionType,
            groupId: input.groupId,
            robloxUserId: input.robloxUserId,
          },
          targetDiscordId: input.targetDiscordId,
        }),
        this.staff.record({
          actionType: 'ROBLOX_GROUP_ACTION',
          guildId: input.guildId,
          staffDiscordId: input.moderatorDiscordId,
          targetId: action.id,
        }),
      ]);

      return { completed: true, message: 'Roblox group action completed.' };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown Roblox API error.';
      await this.markActionFailed(action.id, message);
      return { completed: false, message };
    }
  }

  private async markActionFailed(actionId: string, message: string): Promise<void> {
    await this.prisma.robloxModerationAction.update({
      data: {
        errorMessage: message,
        status: 'FAILED',
      },
      where: { id: actionId },
    });
  }

  private async lookupUser(
    username: string,
  ): Promise<{ readonly id: string; readonly name: string }> {
    const response = await fetch(`${robloxUsersUrl}/usernames/users`, {
      body: JSON.stringify({
        excludeBannedUsers: true,
        usernames: [username],
      }),
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
    });

    if (!response.ok) {
      throw new Error(`Roblox user lookup failed with HTTP ${response.status}.`);
    }

    const data = (await response.json()) as {
      readonly data?: readonly { readonly id: number; readonly name: string }[];
    };
    const user = data.data?.[0];

    if (!user) {
      throw new Error('Roblox user was not found.');
    }

    return { id: String(user.id), name: user.name };
  }

  private async getUserProfile(
    robloxUserId: string,
  ): Promise<{ readonly description: string; readonly name: string }> {
    const response = await fetch(`${robloxUsersUrl}/users/${robloxUserId}`);

    if (!response.ok) {
      throw new Error(`Roblox profile lookup failed with HTTP ${response.status}.`);
    }

    return (await response.json()) as { readonly description: string; readonly name: string };
  }

  private async getGroup(groupId: string): Promise<{ readonly name: string }> {
    const response = await fetch(`${robloxGroupsUrl}/groups/${groupId}`);

    if (!response.ok) {
      throw new Error(`Roblox group lookup failed with HTTP ${response.status}.`);
    }

    return (await response.json()) as { readonly name: string };
  }

  private async authenticatedRobloxFetch(url: string, init: RequestInit): Promise<Response> {
    const response = await this.rawAuthenticatedRobloxFetch(url, init);

    if (response.status !== 403) {
      if (!response.ok) {
        throw new Error(`Roblox API failed with HTTP ${response.status}.`);
      }

      return response;
    }

    const csrfToken = response.headers.get('x-csrf-token');

    if (!csrfToken) {
      throw new Error('Roblox rejected the request and did not return a CSRF token.');
    }

    this.csrfToken = csrfToken;
    const retry = await this.rawAuthenticatedRobloxFetch(url, init);

    if (!retry.ok) {
      throw new Error(`Roblox API failed with HTTP ${retry.status}.`);
    }

    return retry;
  }

  private async rawAuthenticatedRobloxFetch(url: string, init: RequestInit): Promise<Response> {
    return fetch(url, {
      ...init,
      headers: {
        ...init.headers,
        Cookie: `.ROBLOSECURITY=${this.config.cookie}`,
        ...(this.csrfToken ? { 'x-csrf-token': this.csrfToken } : {}),
      },
    });
  }
}
