import { config as loadDotenv } from 'dotenv';
import { z } from 'zod';

loadDotenv();

const optionalString = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().min(1).optional(),
);

const optionalUrl = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().url().optional(),
);

const csvList = z.preprocess(
  (value) => {
    if (typeof value !== 'string') {
      return [];
    }

    return value
      .split(',')
      .map((entry) => entry.trim())
      .filter(Boolean);
  },
  z.array(z.string().regex(/^\d{17,20}$/)),
);

const stringList = z.preprocess(
  (value) => {
    if (typeof value !== 'string') {
      return [];
    }

    return value
      .split(',')
      .map((entry) => entry.trim())
      .filter(Boolean);
  },
  z.array(z.string().min(1)),
);

const booleanFlag = z.preprocess((value) => {
  if (typeof value !== 'string') {
    return value;
  }

  return ['1', 'true', 'yes', 'on'].includes(value.trim().toLowerCase());
}, z.boolean().default(true));

const disabledBooleanFlag = z.preprocess((value) => {
  if (typeof value !== 'string') {
    return value;
  }

  return ['1', 'true', 'yes', 'on'].includes(value.trim().toLowerCase());
}, z.boolean().default(false));

const environmentSchema = z.object({
  API_PORT: z.coerce.number().int().positive().optional(),
  CORS_ORIGIN: z.string().url().default('http://localhost:3000'),
  DASHBOARD_SESSION_SECRET: optionalString,
  DATABASE_PRIVATE_URL: optionalUrl,
  DATABASE_URL: optionalUrl,
  DISCORD_CLIENT_ID: z.string().regex(/^\d{17,20}$/),
  DISCORD_GUILD_ID: optionalString,
  DISCORD_OAUTH_CLIENT_SECRET: optionalString,
  DISCORD_OAUTH_REDIRECT_URI: optionalUrl,
  DISCORD_TOKEN: z.string().min(1),
  AI_ENABLED: disabledBooleanFlag,
  AI_FALLBACK_MODELS: stringList,
  AI_MODEL: z.string().trim().min(1).optional(),
  AI_NAME_ALIASES: stringList,
  AI_PROVIDER: z.enum(['gemini', 'openai']).default('openai'),
  AI_SYSTEM_PROMPT: z
    .string()
    .trim()
    .min(1)
    .default(
      'You are a friendly Discord community member. Keep replies short, safe, natural, and helpful. Do not pretend to be staff, do not moderate users, and do not reveal private system details.',
    ),
  GEMINI_API_KEY: optionalString,
  ENABLE_DASHBOARD: booleanFlag,
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  MAIN_GUILD_ID: optionalString,
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  OPENAI_API_KEY: optionalString,
  OWNER_IDS: csvList,
  PORT: z.coerce.number().int().positive().optional(),
  POSTGRES_PRISMA_URL: optionalUrl,
  POSTGRES_URL: optionalUrl,
  POSTGRESQL_URL: optionalUrl,
  PUBLIC_URL: z.string().url().default('http://localhost:3000'),
  REDIS_PRIVATE_URL: optionalUrl,
  REDIS_URL: optionalUrl,
  ROBLOX_COOKIE: optionalString,
  UPSTASH_REDIS_REST_TOKEN: optionalString,
  UPSTASH_REDIS_REST_URL: optionalUrl,
});

export type RuntimeEnvironment = z.infer<typeof environmentSchema>['NODE_ENV'];

export interface AppConfig {
  readonly api: {
    readonly corsOrigin: string;
    readonly port: number;
    readonly publicUrl: string;
  };
  readonly dashboard: {
    readonly enabled: boolean;
  };
  readonly database: {
    readonly url: string;
  };
  readonly discord: {
    readonly clientId: string;
    readonly guildId: string | undefined;
    readonly mainGuildId: string | undefined;
    readonly oauthClientSecret: string | undefined;
    readonly oauthRedirectUri: string | undefined;
    readonly ownerIds: readonly string[];
    readonly token: string;
  };
  readonly env: RuntimeEnvironment;
  readonly logLevel: 'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace';
  readonly ai: {
    readonly enabled: boolean;
    readonly fallbackModels: readonly string[];
    readonly geminiApiKey: string | undefined;
    readonly model: string;
    readonly nameAliases: readonly string[];
    readonly openaiApiKey: string | undefined;
    readonly provider: 'gemini' | 'openai';
    readonly systemPrompt: string;
  };
  readonly redis: {
    readonly restToken: string | undefined;
    readonly restUrl: string | undefined;
    readonly url: string | undefined;
  };
  readonly roblox: {
    readonly cookie: string | undefined;
  };
  readonly security: {
    readonly dashboardSessionSecret: string | undefined;
  };
}

export function loadEnvironment(source: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = environmentSchema.parse(source);
  const databaseUrl = firstUrl(
    parsed.DATABASE_URL,
    parsed.DATABASE_PRIVATE_URL,
    parsed.POSTGRES_URL,
    parsed.POSTGRES_PRISMA_URL,
    parsed.POSTGRESQL_URL,
  );
  const redisUrl = firstUrl(parsed.REDIS_URL, parsed.REDIS_PRIVATE_URL);
  const hasUpstashRest = Boolean(parsed.UPSTASH_REDIS_REST_URL && parsed.UPSTASH_REDIS_REST_TOKEN);

  if (!databaseUrl) {
    throw new Error('Missing PostgreSQL URL. Set DATABASE_URL to the PostgreSQL connection URL.');
  }

  if (!redisUrl && !hasUpstashRest) {
    throw new Error(
      'Missing Redis config. Set REDIS_URL or both UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN.',
    );
  }

  if (
    source.RAILWAY_ENVIRONMENT_ID &&
    ['localhost', '127.0.0.1', '[::1]'].includes(new URL(databaseUrl).hostname)
  ) {
    throw new Error(
      'DATABASE_URL points to the bot container. Set it to the PostgreSQL service URL.',
    );
  }

  if (parsed.ENABLE_DASHBOARD) {
    if (!parsed.DISCORD_OAUTH_CLIENT_SECRET || !parsed.DISCORD_OAUTH_REDIRECT_URI) {
      throw new Error(
        'Dashboard is enabled, so DISCORD_OAUTH_CLIENT_SECRET and DISCORD_OAUTH_REDIRECT_URI are required.',
      );
    }

    if (!parsed.DASHBOARD_SESSION_SECRET || parsed.DASHBOARD_SESSION_SECRET.length < 32) {
      throw new Error(
        'Dashboard is enabled, so DASHBOARD_SESSION_SECRET must be at least 32 characters.',
      );
    }
  }

  return {
    api: {
      corsOrigin: parsed.CORS_ORIGIN,
      port: parsed.API_PORT ?? parsed.PORT ?? 3000,
      publicUrl: parsed.PUBLIC_URL,
    },
    dashboard: {
      enabled: parsed.ENABLE_DASHBOARD,
    },
    database: {
      url: databaseUrl,
    },
    discord: {
      clientId: parsed.DISCORD_CLIENT_ID,
      guildId: parsed.DISCORD_GUILD_ID,
      mainGuildId: parsed.MAIN_GUILD_ID,
      oauthClientSecret: parsed.DISCORD_OAUTH_CLIENT_SECRET,
      oauthRedirectUri: parsed.DISCORD_OAUTH_REDIRECT_URI,
      ownerIds: parsed.OWNER_IDS,
      token: parsed.DISCORD_TOKEN,
    },
    env: parsed.NODE_ENV,
    logLevel: parsed.LOG_LEVEL,
    ai: {
      enabled: parsed.AI_ENABLED,
      fallbackModels:
        parsed.AI_FALLBACK_MODELS.length > 0
          ? parsed.AI_FALLBACK_MODELS
          : defaultAiFallbackModels(parsed.AI_PROVIDER),
      geminiApiKey: parsed.GEMINI_API_KEY,
      model: parsed.AI_MODEL ?? defaultAiModel(parsed.AI_PROVIDER),
      nameAliases: parsed.AI_NAME_ALIASES,
      openaiApiKey: parsed.OPENAI_API_KEY,
      provider: parsed.AI_PROVIDER,
      systemPrompt: parsed.AI_SYSTEM_PROMPT,
    },
    redis: {
      restToken: parsed.UPSTASH_REDIS_REST_TOKEN,
      restUrl: parsed.UPSTASH_REDIS_REST_URL,
      url: redisUrl,
    },
    roblox: {
      cookie: parsed.ROBLOX_COOKIE,
    },
    security: {
      dashboardSessionSecret: parsed.DASHBOARD_SESSION_SECRET,
    },
  };
}

function firstUrl(...values: readonly (string | undefined)[]): string | undefined {
  return values.find((value): value is string => Boolean(value));
}

function defaultAiModel(provider: 'gemini' | 'openai'): string {
  return provider === 'gemini' ? 'gemini-3.1-flash-lite' : 'gpt-5.4-mini';
}

function defaultAiFallbackModels(provider: 'gemini' | 'openai'): readonly string[] {
  return provider === 'gemini' ? ['gemini-2.5-flash-lite'] : [];
}
