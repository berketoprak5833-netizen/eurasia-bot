import { lockTextChannels } from '../utils/discord.js';
const scamLinkPattern = /(discord(?:app)?\.gift|free-nitro|steamcommunity\.gift|airdrop|crypto.*bonus)/i;
export class AntiRaidService {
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
    async inspectJoin(member) {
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
            await this.logChannels.sendLog(member.guild, 'security', {
                color: 0xf2c94c,
                description: `<@${member.id}> was timed out by anti-raid join protection.`,
                fields: [
                    { name: 'Join count', value: String(joinCount), inline: true },
                    { name: 'Bot joins', value: String(botJoinCount), inline: true },
                    {
                        name: 'Account age',
                        value: `${Math.floor(userAgeMs / 86_400_000)} day(s)`,
                        inline: true,
                    },
                ],
                title: 'Anti-raid join action',
            });
        }
        if (joinCount >= 25) {
            const lockedChannels = await lockTextChannels(member.guild, 'Anti-raid emergency mode: mass joins detected').catch(() => 0);
            await this.auditLogs.record({
                action: 'ANTI_RAID_TRIGGERED',
                guildId: member.guild.id,
                metadata: { joinCount, lockedChannels },
                targetDiscordId: member.id,
            });
            await this.logChannels.sendLog(member.guild, 'security', {
                color: 0xeb5757,
                description: 'Emergency mode was triggered by mass joins.',
                fields: [
                    { name: 'Join count', value: String(joinCount), inline: true },
                    { name: 'Locked channels', value: String(lockedChannels), inline: true },
                ],
                title: 'Anti-raid emergency mode',
            });
        }
    }
    async inspectMessage(message) {
        if (!message.guild || message.author.bot) {
            return;
        }
        const spamCount = await this.incrementWindow(`raid:${message.guild.id}:spam:${message.author.id}`, 10);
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
                this.logChannels.sendLog(message.guild, 'security', {
                    color: 0xeb5757,
                    description: `<@${message.author.id}> was timed out by anti-raid message protection.`,
                    fields: [
                        { name: 'Spam count', value: String(spamCount), inline: true },
                        { name: 'Mentions', value: String(mentionCount), inline: true },
                        { name: 'Scam link', value: hasScamLink ? 'yes' : 'no', inline: true },
                    ],
                    title: 'Anti-raid message action',
                }),
            ]);
        }
    }
    async incrementWindow(key, seconds) {
        const count = await this.redis.incr(key);
        if (count === 1) {
            await this.redis.expire(key, seconds);
        }
        return count;
    }
}
//# sourceMappingURL=antiRaidService.js.map