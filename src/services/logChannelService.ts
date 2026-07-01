import {
  ChannelType,
  EmbedBuilder,
  PermissionFlagsBits,
  type Guild,
  type GuildTextBasedChannel,
} from 'discord.js';

import type { DatabaseClient } from '../database/prisma.js';
import type { Prisma } from '../generated/prisma/client.js';
import { isGuildTextChannel } from '../utils/discord.js';
import type { AuditLogService } from './auditLogService.js';

export type LogChannelType =
  | 'ai'
  | 'applications'
  | 'backups'
  | 'economy'
  | 'members'
  | 'messaging'
  | 'moderation'
  | 'roles'
  | 'security'
  | 'system'
  | 'tickets'
  | 'verification';

export interface LogChannelConfig {
  readonly categoryId: string;
  readonly channels: Partial<Record<LogChannelType, string>>;
}

export interface LogChannelDefinition {
  readonly key: LogChannelType;
  readonly name: string;
  readonly topic: string;
}

export const logChannelDefinitions: readonly LogChannelDefinition[] = [
  {
    key: 'moderation',
    name: 'mod-logs',
    topic: 'Global bans, mutes, warnings, blacklist, and lookup-sensitive moderation actions.',
  },
  {
    key: 'tickets',
    name: 'ticket-logs',
    topic: 'Ticket creation, claims, closes, and support workflow events.',
  },
  {
    key: 'applications',
    name: 'application-logs',
    topic: 'Application panels, submissions, reviews, approvals, and rejections.',
  },
  {
    key: 'members',
    name: 'member-logs',
    topic: 'Member joins, leaves, verification, and country analytics events.',
  },
  {
    key: 'verification',
    name: 'verification-logs',
    topic: 'Captcha attempts, country selection, Roblox verification, and anti-alt checks.',
  },
  {
    key: 'security',
    name: 'security-logs',
    topic: 'Anti-raid, anti-nuke, permission abuse, and emergency protection events.',
  },
  {
    key: 'economy',
    name: 'economy-logs',
    topic: 'Country economy payouts, purchases, balance changes, and source updates.',
  },
  {
    key: 'ai',
    name: 'ai-logs',
    topic: 'AI channel configuration and AI runtime warnings.',
  },
  {
    key: 'messaging',
    name: 'message-logs',
    topic: 'Bot say/embed message sends, edits, and deletes.',
  },
  {
    key: 'roles',
    name: 'role-logs',
    topic: 'Staff role mappings and role synchronization events.',
  },
  {
    key: 'backups',
    name: 'backup-logs',
    topic: 'Server backup creation and restore activity.',
  },
  {
    key: 'system',
    name: 'system-logs',
    topic: 'Bot setup, platform status, configuration, and system events.',
  },
];

export class LogChannelService {
  public constructor(
    private readonly prisma: DatabaseClient,
    private readonly auditLogs: AuditLogService,
  ) {}

  public listDefinitions(): readonly LogChannelDefinition[] {
    return logChannelDefinitions;
  }

  public async setupCategory(input: {
    readonly actorDiscordId: string;
    readonly categoryName?: string;
    readonly guild: Guild;
  }): Promise<{
    readonly categoryId: string;
    readonly channels: Record<LogChannelType, string>;
    readonly createdChannels: number;
  }> {
    const categoryName = input.categoryName?.trim() || 'EurAsia Logs';
    const botMember = input.guild.members.me;

    if (!botMember?.permissions.has(PermissionFlagsBits.ManageChannels)) {
      throw new Error('I need Manage Channels permission to create log channels.');
    }

    const logPermissionOverwrites = [
      {
        deny: [PermissionFlagsBits.ViewChannel],
        id: input.guild.roles.everyone,
      },
      {
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.EmbedLinks,
          PermissionFlagsBits.ReadMessageHistory,
        ],
        id: botMember.id,
      },
    ];

    const existingConfig = await this.getConfig(input.guild.id);
    const category =
      (existingConfig?.categoryId
        ? await input.guild.channels.fetch(existingConfig.categoryId).catch(() => null)
        : null) ??
      (await input.guild.channels.create({
        name: categoryName,
        permissionOverwrites: logPermissionOverwrites,
        reason: 'Network bot log channel setup',
        type: ChannelType.GuildCategory,
      }));
    const channels: Record<LogChannelType, string> = {} as Record<LogChannelType, string>;
    let createdChannels = 0;

    for (const definition of logChannelDefinitions) {
      const configuredId = existingConfig?.channels[definition.key];
      const configuredChannel = configuredId
        ? await input.guild.channels.fetch(configuredId).catch(() => null)
        : null;
      const existingChannel =
        configuredChannel ??
        input.guild.channels.cache.find(
          (channel) =>
            channel.parentId === category.id &&
            channel.name === definition.name &&
            isGuildTextChannel(channel),
        );

      if (existingChannel && isGuildTextChannel(existingChannel)) {
        channels[definition.key] = existingChannel.id;
        continue;
      }

      const channel = await input.guild.channels.create({
        name: definition.name,
        parent: category.id,
        permissionOverwrites: logPermissionOverwrites,
        reason: 'Network bot log channel setup',
        topic: definition.topic,
        type: ChannelType.GuildText,
      });

      channels[definition.key] = channel.id;
      createdChannels += 1;
    }

    await this.saveConfig(input.guild.id, input.actorDiscordId, {
      categoryId: category.id,
      channels,
    });
    await this.auditLogs.record({
      action: 'CONFIG_UPDATED',
      actorDiscordId: input.actorDiscordId,
      guildId: input.guild.id,
      metadata: {
        categoryId: category.id,
        channels,
        type: 'log_channels',
      },
    });

    await this.sendLog(input.guild, 'system', {
      description: `<@${input.actorDiscordId}> configured server log channels.`,
      fields: [
        { name: 'Category', value: `<#${category.id}>`, inline: true },
        { name: 'Created channels', value: String(createdChannels), inline: true },
      ],
      title: 'Log channels configured',
    });

    return { categoryId: category.id, channels, createdChannels };
  }

  public async setChannel(input: {
    readonly actorDiscordId: string;
    readonly channel: GuildTextBasedChannel;
    readonly guild: Guild;
    readonly type: LogChannelType;
  }): Promise<LogChannelConfig> {
    const current = await this.getConfig(input.guild.id);
    const nextConfig: LogChannelConfig = {
      categoryId: current?.categoryId ?? input.channel.parentId ?? input.channel.id,
      channels: {
        ...(current?.channels ?? {}),
        [input.type]: input.channel.id,
      },
    };

    await this.saveConfig(input.guild.id, input.actorDiscordId, nextConfig);
    await this.auditLogs.record({
      action: 'CONFIG_UPDATED',
      actorDiscordId: input.actorDiscordId,
      guildId: input.guild.id,
      metadata: {
        channelId: input.channel.id,
        logType: input.type,
        type: 'log_channel_mapping',
      },
    });
    await this.sendLog(input.guild, input.type, {
      description: `<@${input.actorDiscordId}> mapped **${input.type}** logs to <#${input.channel.id}>.`,
      title: 'Log channel mapped',
    });

    return nextConfig;
  }

  public async getConfig(guildId: string): Promise<LogChannelConfig | undefined> {
    const row = await this.prisma.configuration.findUnique({
      where: { guildId_key: { guildId, key: 'log_channels' } },
    });

    if (!row?.value || typeof row.value !== 'object' || Array.isArray(row.value)) {
      return undefined;
    }

    const value = row.value as Record<string, unknown>;
    const categoryId = typeof value.categoryId === 'string' ? value.categoryId : undefined;
    const rawChannels =
      value.channels && typeof value.channels === 'object' && !Array.isArray(value.channels)
        ? (value.channels as Record<string, unknown>)
        : {};

    if (!categoryId) {
      return undefined;
    }

    return {
      categoryId,
      channels: Object.fromEntries(
        logChannelDefinitions
          .map((definition) => [definition.key, rawChannels[definition.key]])
          .filter((entry): entry is [LogChannelType, string] => typeof entry[1] === 'string'),
      ),
    };
  }

  public async sendLog(
    guild: Guild,
    type: LogChannelType,
    input: {
      readonly color?: number;
      readonly description: string;
      readonly fields?: readonly {
        readonly inline?: boolean;
        readonly name: string;
        readonly value: string;
      }[];
      readonly title: string;
    },
  ): Promise<void> {
    const config = await this.getConfig(guild.id);
    const channelId = config?.channels[type] ?? config?.channels.system;

    if (!channelId) {
      return;
    }

    const channel = await guild.channels.fetch(channelId).catch(() => null);

    if (!isGuildTextChannel(channel)) {
      return;
    }

    await this.sendEmbed(channel, input);
  }

  private async saveConfig(
    guildId: string,
    updatedBy: string,
    config: LogChannelConfig,
  ): Promise<void> {
    await this.prisma.configuration.upsert({
      create: {
        guildId,
        key: 'log_channels',
        updatedBy,
        value: config as unknown as Prisma.InputJsonValue,
      },
      update: {
        updatedBy,
        value: config as unknown as Prisma.InputJsonValue,
      },
      where: {
        guildId_key: {
          guildId,
          key: 'log_channels',
        },
      },
    });
  }

  private async sendEmbed(
    channel: GuildTextBasedChannel,
    input: {
      readonly color?: number;
      readonly description: string;
      readonly fields?: readonly {
        readonly inline?: boolean;
        readonly name: string;
        readonly value: string;
      }[];
      readonly title: string;
    },
  ): Promise<void> {
    const embed = new EmbedBuilder()
      .setTitle(input.title)
      .setDescription(input.description)
      .setColor(input.color ?? 0x2f80ed)
      .setTimestamp();

    if (input.fields?.length) {
      embed.addFields(
        input.fields.map((field) => ({
          inline: field.inline ?? false,
          name: field.name.slice(0, 256),
          value: field.value.slice(0, 1024) || 'None',
        })),
      );
    }

    await channel.send({ embeds: [embed] }).catch(() => undefined);
  }
}
