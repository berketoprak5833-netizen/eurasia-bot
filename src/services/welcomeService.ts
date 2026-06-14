import type { GuildMember, PartialGuildMember } from 'discord.js';

import type { DatabaseClient } from '../database/prisma.js';
import { isGuildTextChannel } from '../utils/discord.js';

interface WelcomeConfig {
  readonly goodbye?: string;
  readonly welcome?: string;
}

export class WelcomeService {
  public constructor(private readonly prisma: DatabaseClient) {}

  public async sendWelcome(member: GuildMember): Promise<void> {
    const config = await this.getConfig(member.guild.id);
    const template = config.welcome ?? 'Welcome {user} to {server}.';
    const channel = member.guild.systemChannel;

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
    const channel = member.guild.systemChannel;

    if (!isGuildTextChannel(channel)) {
      return;
    }

    await channel.send({
      content: this.render(template, member),
    });
  }

  private async getConfig(guildId: string): Promise<WelcomeConfig> {
    const row = await this.prisma.configuration.findUnique({
      where: { guildId_key: { guildId, key: 'welcome' } },
    });

    return (row?.value ?? {}) as WelcomeConfig;
  }

  private render(template: string, member: GuildMember | PartialGuildMember): string {
    return template
      .replaceAll('{user}', `<@${member.id}>`)
      .replaceAll('{server}', member.guild.name);
  }
}
