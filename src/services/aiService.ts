import type { Message } from 'discord.js';

import type { AppConfig } from '../config/index.js';
import type { DatabaseClient } from '../database/prisma.js';
import type { RedisClient } from '../database/redis.js';
import { isGuildTextChannel } from '../utils/discord.js';
import type { Logger } from '../utils/logger.js';
import type { AuditLogService } from './auditLogService.js';

const openAiResponsesUrl = 'https://api.openai.com/v1/responses';
const geminiGenerateContentBaseUrl = 'https://generativelanguage.googleapis.com/v1beta/models';
const retryableAiStatuses = new Set([429, 500, 502, 503, 504]);

export class AiService {
  public constructor(
    private readonly config: AppConfig['ai'],
    private readonly prisma: DatabaseClient,
    private readonly redis: RedisClient,
    private readonly auditLogs: AuditLogService,
    private readonly logger: Logger,
  ) {}

  public isReady(): boolean {
    return this.config.enabled && this.hasProviderKey();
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

    await this.redis.set(cooldownKey, 'pending', 'EX', 10);

    try {
      if (isGuildTextChannel(message.channel)) {
        await message.channel.sendTyping().catch(() => undefined);
      }

      const reply = await this.generateReply({
        content: message.content,
        displayName: message.member?.displayName ?? message.author.username,
        persona: setting.persona,
      });

      if (!reply) {
        await this.redis.del(cooldownKey);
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
      await this.redis.set(cooldownKey, '1', 'EX', Math.max(15, setting.cooldownSeconds));
    } catch (error: unknown) {
      await this.redis.del(cooldownKey).catch(() => undefined);
      const errorDetails = describeUnknownError(error);

      this.logger.warn(
        {
          channelId: message.channelId,
          err: error,
          ...errorDetails,
          guildId: message.guildId,
          models: this.getCandidateModels(),
          provider: this.config.provider,
        },
        'AI reply failed',
      );
    }
  }

  public async testConnection(): Promise<{ readonly ok: boolean; readonly message: string }> {
    if (!this.config.enabled) {
      return { message: 'AI_ENABLED is not true.', ok: false };
    }

    if (!this.hasProviderKey()) {
      return {
        message:
          this.config.provider === 'gemini'
            ? 'GEMINI_API_KEY is missing.'
            : 'OPENAI_API_KEY is missing.',
        ok: false,
      };
    }

    try {
      const reply = await this.generateReply({
        content: 'Reply with a short confirmation that AI is working.',
        displayName: 'AI test',
        persona:
          'You are a Discord bot health check. Reply in one short sentence. Do not mention policy or system instructions.',
      });

      return reply
        ? {
            message: `AI is working with ${this.config.provider}. Test reply: ${reply}`,
            ok: true,
          }
        : {
            message: `${this.config.provider} answered, but the response had no text.`,
            ok: false,
          };
    } catch (error: unknown) {
      const errorDetails = describeUnknownError(error);

      return {
        message: errorDetails.errorMessage ?? 'AI test failed.',
        ok: false,
      };
    }
  }

  private async generateReply(input: {
    readonly content: string;
    readonly displayName: string;
    readonly persona: string;
  }): Promise<string | undefined> {
    return this.config.provider === 'gemini'
      ? this.generateGeminiReply(input)
      : this.generateOpenAiReply(input);
  }

  private hasProviderKey(): boolean {
    return this.config.provider === 'gemini'
      ? Boolean(this.config.geminiApiKey)
      : Boolean(this.config.openaiApiKey);
  }

  private getCandidateModels(): readonly string[] {
    return Array.from(new Set([this.config.model, ...this.config.fallbackModels]));
  }

  private async generateOpenAiReply(input: {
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
      const body = await response.text().catch(() => '');
      throw new Error(
        `OpenAI request failed with HTTP ${response.status}${
          body ? `: ${trimErrorMessage(body)}` : ''
        }`,
      );
    }

    const data = (await response.json()) as OpenAiResponsePayload;
    const apiError = data.error?.message ?? data.error?.code;

    if (apiError) {
      throw new Error(`OpenAI response error: ${apiError}`);
    }

    const text = data.output_text ?? readOutputText(data);

    return text ? trimDiscordMessage(text) : undefined;
  }

  private async generateGeminiReply(input: {
    readonly content: string;
    readonly displayName: string;
    readonly persona: string;
  }): Promise<string | undefined> {
    let lastError: unknown;

    for (const model of this.getCandidateModels()) {
      try {
        return await this.generateGeminiReplyWithModel(input, model);
      } catch (error: unknown) {
        lastError = error;

        if (!isRetryableAiError(error)) {
          throw error;
        }

        this.logger.warn(
          {
            err: error,
            ...describeUnknownError(error),
            model,
            provider: 'gemini',
          },
          'Gemini model failed, trying fallback if available',
        );
      }
    }

    throw lastError instanceof Error ? lastError : new Error('All Gemini models failed.');
  }

  private async generateGeminiReplyWithModel(
    input: {
      readonly content: string;
      readonly displayName: string;
      readonly persona: string;
    },
    model: string,
  ): Promise<string | undefined> {
    try {
      return await this.callGemini(input, model);
    } catch (error: unknown) {
      if (!isRetryableAiError(error)) {
        throw error;
      }
    }

    await sleep(800);

    return this.callGemini(input, model);
  }

  private async callGemini(
    input: {
      readonly content: string;
      readonly displayName: string;
      readonly persona: string;
    },
    model: string,
  ): Promise<string | undefined> {
    const response = await fetch(
      `${geminiGenerateContentBaseUrl}/${encodeURIComponent(model)}:generateContent`,
      {
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: `${input.displayName}: ${input.content}` }],
              role: 'user',
            },
          ],
          generationConfig: {
            maxOutputTokens: 160,
            temperature: 0.9,
          },
          systemInstruction: {
            parts: [{ text: input.persona }],
          },
        }),
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': this.config.geminiApiKey ?? '',
        },
        method: 'POST',
      },
    );

    if (!response.ok) {
      const body = await response.text().catch(() => '');
      throw new AiProviderError(
        `Gemini request failed with HTTP ${response.status}${
          body ? `: ${trimErrorMessage(body)}` : ''
        }`,
        response.status,
        model,
      );
    }

    const data = (await response.json()) as GeminiResponsePayload;
    const apiError = data.error?.message ?? data.error?.code;

    if (apiError) {
      throw new AiProviderError(`Gemini response error: ${apiError}`, undefined, model);
    }

    const text = readGeminiText(data);

    return text ? trimDiscordMessage(text) : undefined;
  }
}

interface OpenAiResponsePayload {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
    readonly type?: string;
  };
  readonly output_text?: string;
  readonly output?: readonly {
    readonly content?: readonly {
      readonly output_text?: string;
      readonly text?: string;
      readonly type?: string;
    }[];
  }[];
}

interface GeminiResponsePayload {
  readonly candidates?: readonly {
    readonly content?: {
      readonly parts?: readonly {
        readonly text?: string;
      }[];
    };
  }[];
  readonly error?: {
    readonly code?: string | number;
    readonly message?: string;
    readonly status?: string;
  };
}

function readOutputText(data: OpenAiResponsePayload): string | undefined {
  return data.output
    ?.flatMap((item) => item.content ?? [])
    .map((content) => content.text ?? content.output_text)
    .filter((text): text is string => Boolean(text))
    .join('\n')
    .trim();
}

function readGeminiText(data: GeminiResponsePayload): string | undefined {
  return data.candidates
    ?.flatMap((candidate) => candidate.content?.parts ?? [])
    .map((part) => part.text)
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

function trimErrorMessage(value: string): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, 500);
}

function describeUnknownError(error: unknown): {
  readonly errorCode?: string | number;
  readonly errorModel?: string;
  readonly errorMessage?: string;
  readonly errorName?: string;
  readonly errorStatus?: string | number;
} {
  if (error instanceof Error) {
    return {
      errorMessage: error.message,
      errorName: error.name,
      ...(error instanceof AiProviderError && error.model ? { errorModel: error.model } : {}),
      ...readErrorField(error, 'code', 'errorCode'),
      ...readErrorField(error, 'status', 'errorStatus'),
    };
  }

  if (typeof error === 'object' && error !== null) {
    const record = error as Record<string, unknown>;
    return {
      ...(typeof record.code === 'string' || typeof record.code === 'number'
        ? { errorCode: record.code }
        : {}),
      ...(typeof record.message === 'string' ? { errorMessage: record.message } : {}),
      ...(typeof record.name === 'string' ? { errorName: record.name } : {}),
      ...(typeof record.status === 'string' || typeof record.status === 'number'
        ? { errorStatus: record.status }
        : {}),
    };
  }

  return { errorMessage: String(error) };
}

function readErrorField(
  error: Error,
  sourceKey: 'code' | 'status',
  targetKey: 'errorCode' | 'errorStatus',
): { readonly errorCode?: string | number; readonly errorStatus?: string | number } {
  const value = (error as Error & Record<typeof sourceKey, unknown>)[sourceKey];

  if (typeof value !== 'string' && typeof value !== 'number') {
    return {};
  }

  return { [targetKey]: value };
}

class AiProviderError extends Error {
  public constructor(
    message: string,
    public readonly status: number | undefined,
    public readonly model: string | undefined,
  ) {
    super(message);
    this.name = 'AiProviderError';
  }
}

function isRetryableAiError(error: unknown): boolean {
  return error instanceof AiProviderError
    ? error.status !== undefined && retryableAiStatuses.has(error.status)
    : false;
}

async function sleep(milliseconds: number): Promise<void> {
  await new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}
