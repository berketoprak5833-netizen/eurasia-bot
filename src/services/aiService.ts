import type { Message } from 'discord.js';

import type { AppConfig } from '../config/index.js';
import type { DatabaseClient } from '../database/prisma.js';
import type { RedisClient } from '../database/redis.js';
import { isGuildTextChannel } from '../utils/discord.js';
import type { Logger } from '../utils/logger.js';
import type { AuditLogService } from './auditLogService.js';

const openAiResponsesUrl = 'https://api.openai.com/v1/responses';

export class AiService {
  public constructor(
    private readonly config: AppConfig['ai'],
    private readonly prisma: DatabaseClient,
    private readonly redis: RedisClient,
    private readonly auditLogs: AuditLogService,
    private readonly logger: Logger,
  ) {}

  public isReady(): boolean {
    return this.config.enabled && Boolean(this.config.openaiApiKey);
  }

  public async enableChannel(input: {
    readonly channelId: string;
    readonly createdByDiscordId: string;
    readonly guildId: string;
    readonly persona?: string;
  }): Promise<void> {
    await this.prisma.aiChannelSetting.upsert({
      create: {
        channelId: input.channelId,
        createdByDiscordId: input.createdByDiscordId,
        guildId: input.guildId,
        persona: input.persona ?? this.config.systemPrompt,
      },
      update: {
        enabled: true,
        persona: input.persona ?? this.config.systemPrompt,
      },
      where: {
        guildId_channelId: {
          channelId: input.channelId,
          guildId: input.guildId,
        },
      },
    });

    await this.auditLogs.record({
      action: 'AI_CHANNEL_CONFIGURED',
      actorDiscordId: input.createdByDiscordId,
      guildId: input.guildId,
      metadata: {
        channelId: input.channelId,
        enabled: true,
      },
    });
  }

  public async disableChannel(input: {
    readonly channelId: string;
    readonly guildId: string;
    readonly updatedByDiscordId: string;
  }): Promise<void> {
    await this.prisma.aiChannelSetting.updateMany({
      data: { enabled: false },
      where: {
        channelId: input.channelId,
        guildId: input.guildId,
      },
    });

    await this.auditLogs.record({
      action: 'AI_CHANNEL_CONFIGURED',
      actorDiscordId: input.updatedByDiscordId,
      guildId: input.guildId,
      metadata: {
        channelId: input.channelId,
        enabled: false,
      },
    });
  }

  public async listChannels(guildId: string): Promise<
    readonly {
      readonly channelId: string;
      readonly cooldownSeconds: number;
      readonly enabled: boolean;
      readonly persona: string;
    }[]
  > {
    return this.prisma.aiChannelSetting.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        channelId: true,
        cooldownSeconds: true,
        enabled: true,
        persona: true,
      },
      take: 20,
      where: { guildId },
    });
  }

  public async maybeReply(message: Message): Promise<void> {
    if (!message.inGuild() || message.author.bot || !message.content.trim()) {
      return;
    }

    const setting = await this.prisma.aiChannelSetting.findUnique({
      where: {
        guildId_channelId: {
          channelId: message.channelId,
          guildId: message.guildId,
        },
      },
    });

    if (!setting?.enabled || !this.isReady()) {
      return;
    }

    const cooldownKey = `ai:channel:${message.guildId}:${message.channelId}`;
    const cooldownExists = await this.redis.get(cooldownKey);

    if (cooldownExists) {
      return;
    }

    await this.redis.set(cooldownKey, '1', 'EX', Math.max(15, setting.cooldownSeconds));

    if (isGuildTextChannel(message.channel)) {
      await message.channel.sendTyping().catch(() => undefined);
    }

    const reply = await this.generateReply({
      content: message.content,
      displayName: message.member?.displayName ?? message.author.username,
      persona: setting.persona,
    }).catch((error: unknown) => {
      this.logger.warn({ error }, 'AI reply failed');
      return undefined;
    });

    if (!reply) {
      return;
    }

    await message.reply({
      allowedMentions: {
        repliedUser: false,
        roles: [],
        users: [],
      },
      content: reply,
    });
  }

  private async generateReply(input: {
    readonly content: string;
    readonly displayName: string;
    readonly persona: string;
  }): Promise<string | undefined> {
    const response = await fetch(openAiResponsesUrl, {
      body: JSON.stringify({
        input: `${input.displayName}: ${input.content}`,
        instructions: input.persona,
        max_output_tokens: 160,
        model: this.config.model,
        store: false,
      }),
      headers: {
        Authorization: `Bearer ${this.config.openaiApiKey}`,
        'Content-Type': 'application/json',
      },
      method: 'POST',
    });

    if (!response.ok) {
      throw new Error(`OpenAI request failed with HTTP ${response.status}`);
    }

    const data = (await response.json()) as OpenAiResponsePayload;
    const text = data.output_text ?? readOutputText(data);

    return text ? trimDiscordMessage(text) : undefined;
  }
}

interface OpenAiResponsePayload {
  readonly output_text?: string;
  readonly output?: readonly {
    readonly content?: readonly {
      readonly text?: string;
      readonly type?: string;
    }[];
  }[];
}

function readOutputText(data: OpenAiResponsePayload): string | undefined {
  return data.output
    ?.flatMap((item) => item.content ?? [])
    .map((content) => content.text)
    .filter((text): text is string => Boolean(text))
    .join('\n')
    .trim();
}

function trimDiscordMessage(value: string): string {
  const cleaned = value
    .replaceAll('@everyone', '@\u200beveryone')
    .replaceAll('@here', '@\u200bhere');

  return cleaned.length > 1800 ? `${cleaned.slice(0, 1797)}...` : cleaned;
}
