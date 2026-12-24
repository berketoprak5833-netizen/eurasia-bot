import { isGuildTextChannel } from '../utils/discord.js';
export class WelcomeService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async sendWelcome(member) {
        const config = await this.getConfig(member.guild.id);
        const template = config.welcome ?? 'Welcome {user} to {server}.';
        const channel = config.welcomeChannelId
            ? await member.guild.channels.fetch(config.welcomeChannelId).catch(() => null)
            : member.guild.systemChannel;
        if (!isGuildTextChannel(channel)) {
            return;
        }
        await channel.send({
            content: this.render(template, member),
        });
    }
    async sendGoodbye(member) {
        const config = await this.getConfig(member.guild.id);
        const template = config.goodbye ?? '{user} left {server}.';
        const channel = config.goodbyeChannelId
            ? await member.guild.channels.fetch(config.goodbyeChannelId).catch(() => null)
            : member.guild.systemChannel;
        if (!isGuildTextChannel(channel)) {
            return;
        }
        await channel.send({
            content: this.render(template, member),
        });
    }
    async setWelcome(input) {
        const config = await this.getConfig(input.guildId);
        await this.saveConfig(input.guildId, input.updatedByDiscordId, {
            ...config,
            welcome: input.message,
            welcomeChannelId: input.channelId,
        });
    }
    async setGoodbye(input) {
        const config = await this.getConfig(input.guildId);
        await this.saveConfig(input.guildId, input.updatedByDiscordId, {
            ...config,
            goodbye: input.message,
            goodbyeChannelId: input.channelId,
        });
    }
    async getWelcomeConfig(guildId) {
        return this.getConfig(guildId);
    }
    async getConfig(guildId) {
        const row = await this.prisma.configuration.findUnique({
            where: { guildId_key: { guildId, key: 'welcome' } },
        });
        return (row?.value ?? {});
    }
    async saveConfig(guildId, updatedBy, config) {
        await this.prisma.configuration.upsert({
            create: {
                guildId,
                key: 'welcome',
                updatedBy,
                value: config,
            },
            update: {
                updatedBy,
                value: config,
            },
            where: {
                guildId_key: {
                    guildId,
                    key: 'welcome',
                },
            },
        });
    }
    render(template, member) {
        return template
            .replaceAll('{user}', `<@${member.id}>`)
            .replaceAll('{server}', member.guild.name);
    }
}
//# sourceMappingURL=welcomeService.js.map