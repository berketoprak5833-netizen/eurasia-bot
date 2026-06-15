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

const environmentSchema = z.object({
  API_PORT: z.coerce.number().int().positive().optional(),
  CORS_ORIGIN: z.string().url().default('http://localhost:3000'),
  DASHBOARD_SESSION_SECRET: z.string().min(32),
  DATABASE_PRIVATE_URL: optionalUrl,
  DATABASE_URL: optionalUrl,
  DISCORD_CLIENT_ID: z.string().regex(/^\d{17,20}$/),
  DISCORD_GUILD_ID: optionalString,
  DISCORD_OAUTH_CLIENT_SECRET: z.string().min(1),
  DISCORD_OAUTH_REDIRECT_URI: z.string().url(),
  DISCORD_TOKEN: z.string().min(1),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  MAIN_GUILD_ID: optionalString,
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  OWNER_IDS: csvList,
  PORT: z.coerce.number().int().positive().optional(),
  POSTGRES_PRISMA_URL: optionalUrl,
  POSTGRES_URL: optionalUrl,
  POSTGRESQL_URL: optionalUrl,
  PUBLIC_URL: z.string().url().default('http://localhost:3000'),
  REDIS_PRIVATE_URL: optionalUrl,
  REDIS_URL: optionalUrl,
});

export type RuntimeEnvironment = z.infer<typeof environmentSchema>['NODE_ENV'];

export interface AppConfig {
  readonly api: {
    readonly corsOrigin: string;
    readonly port: number;
    readonly publicUrl: string;
  };
  readonly database: {
    readonly url: string;
  };
  readonly discord: {
    readonly clientId: string;
    readonly guildId: string | undefined;
    readonly mainGuildId: string | undefined;
    readonly oauthClientSecret: string;
    readonly oauthRedirectUri: string;
    readonly ownerIds: readonly string[];
    readonly token: string;
  };
  readonly env: RuntimeEnvironment;
  readonly logLevel: 'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace';
  readonly redis: {
    readonly url: string;
  };
  readonly security: {
    readonly dashboardSessionSecret: string;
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

  if (!databaseUrl) {
    throw new Error('Missing PostgreSQL URL. Set DATABASE_URL in Railway app service variables.');
  }

  if (!redisUrl) {
    throw new Error('Missing Redis URL. Set REDIS_URL in Railway app service variables.');
  }

  if (
    parsed.NODE_ENV === 'production' &&
    (databaseUrl.includes('localhost') || databaseUrl.includes('127.0.0.1'))
  ) {
    throw new Error('DATABASE_URL points to localhost. Use the Railway PostgreSQL URL instead.');
  }

  return {
    api: {
      corsOrigin: parsed.CORS_ORIGIN,
      port: parsed.API_PORT ?? parsed.PORT ?? 3000,
      publicUrl: parsed.PUBLIC_URL,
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
    redis: {
      url: redisUrl,
    },
    security: {
      dashboardSessionSecret: parsed.DASHBOARD_SESSION_SECRET,
    },
  };
}

function firstUrl(...values: readonly (string | undefined)[]): string | undefined {
  return values.find((value): value is string => Boolean(value));
}
