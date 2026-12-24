const robloxUsersUrl = 'https://users.roblox.com/v1';
const robloxGroupsUrl = 'https://groups.roblox.com/v1';
export class RobloxService {
    config;
    prisma;
    auditLogs;
    staff;
    csrfToken;
    constructor(config, prisma, auditLogs, staff) {
        this.config = config;
        this.prisma = prisma;
        this.auditLogs = auditLogs;
        this.staff = staff;
    }
    async createVerificationChallenge(input) {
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
    async confirmVerification(input) {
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
    async getLinkedAccount(discordId) {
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
    async bindGroup(input) {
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
    async performGroupAction(input) {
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
                await this.authenticatedRobloxFetch(`${robloxGroupsUrl}/groups/${input.groupId}/users/${input.robloxUserId}`, { method: 'DELETE' });
            }
            else {
                if (!input.roleId) {
                    throw new Error('Demote requires a Roblox role ID to move the member into.');
                }
                await this.authenticatedRobloxFetch(`${robloxGroupsUrl}/groups/${input.groupId}/users/${input.robloxUserId}`, {
                    body: JSON.stringify({ roleId: Number(input.roleId) }),
                    headers: { 'Content-Type': 'application/json' },
                    method: 'PATCH',
                });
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
        }
        catch (error) {
            const message = error instanceof Error ? error.message : 'Unknown Roblox API error.';
            await this.markActionFailed(action.id, message);
            return { completed: false, message };
        }
    }
    async markActionFailed(actionId, message) {
        await this.prisma.robloxModerationAction.update({
            data: {
                errorMessage: message,
                status: 'FAILED',
            },
            where: { id: actionId },
        });
    }
    async lookupUser(username) {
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
        const data = (await response.json());
        const user = data.data?.[0];
        if (!user) {
            throw new Error('Roblox user was not found.');
        }
        return { id: String(user.id), name: user.name };
    }
    async getUserProfile(robloxUserId) {
        const response = await fetch(`${robloxUsersUrl}/users/${robloxUserId}`);
        if (!response.ok) {
            throw new Error(`Roblox profile lookup failed with HTTP ${response.status}.`);
        }
        return (await response.json());
    }
    async getGroup(groupId) {
        const response = await fetch(`${robloxGroupsUrl}/groups/${groupId}`);
        if (!response.ok) {
            throw new Error(`Roblox group lookup failed with HTTP ${response.status}.`);
        }
        return (await response.json());
    }
    async authenticatedRobloxFetch(url, init) {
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
    async rawAuthenticatedRobloxFetch(url, init) {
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
//# sourceMappingURL=robloxService.js.map