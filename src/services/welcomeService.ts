import type { GuildMember, PartialGuildMember } from 'discord.js';

import type { DatabaseClient } from '../database/prisma.js';
import type { Prisma } from '../generated/prisma/client.js';
import { isGuildTextChannel } from '../utils/discord.js';

export interface WelcomeConfig {
  readonly goodbye?: string;
  readonly goodbyeChannelId?: string;
  readonly welcome?: string;
  readonly welcomeChannelId?: string;
}

export class WelcomeService {
  public constructor(private readonly prisma: DatabaseClient) {}

  public async sendWelcome(member: GuildMember): Promise<void> {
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

  public async sendGoodbye(member: GuildMember | PartialGuildMember): Promise<void> {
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

  public async setWelcome(input: {
    readonly channelId: string;
    readonly guildId: string;
    readonly message: string;
    readonly updatedByDiscordId: string;
  }): Promise<void> {
    const config = await this.getConfig(input.guildId);

    await this.saveConfig(input.guildId, input.updatedByDiscordId, {
      ...config,
      welcome: input.message,
      welcomeChannelId: input.channelId,
    });
  }

  public async setGoodbye(input: {
    readonly channelId: string;
    readonly guildId: string;
    readonly message: string;
    readonly updatedByDiscordId: string;
  }): Promise<void> {
    const config = await this.getConfig(input.guildId);

    await this.saveConfig(input.guildId, input.updatedByDiscordId, {
      ...config,
      goodbye: input.message,
      goodbyeChannelId: input.channelId,
    });
  }

  public async getWelcomeConfig(guildId: string): Promise<WelcomeConfig> {
    return this.getConfig(guildId);
  }

  private async getConfig(guildId: string): Promise<WelcomeConfig> {
    const row = await this.prisma.configuration.findUnique({
      where: { guildId_key: { guildId, key: 'welcome' } },
    });

    return (row?.value ?? {}) as WelcomeConfig;
  }

  private async saveConfig(
    guildId: string,
    updatedBy: string,
    config: WelcomeConfig,
  ): Promise<void> {
    await this.prisma.configuration.upsert({
      create: {
        guildId,
        key: 'welcome',
        updatedBy,
        value: config as Prisma.InputJsonValue,
      },
      update: {
        updatedBy,
        value: config as Prisma.InputJsonValue,
      },
      where: {
        guildId_key: {
          guildId,
          key: 'welcome',
        },
      },
    });
  }

  private render(template: string, member: GuildMember | PartialGuildMember): string {
    return template
      .replaceAll('{user}', `<@${member.id}>`)
      .replaceAll('{server}', member.guild.name);
  }
}
