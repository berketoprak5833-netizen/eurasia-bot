import { config as loadDotenv } from 'dotenv';
import { z } from 'zod';

loadDotenv();

const optionalString = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().min(1).optional(),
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
  DATABASE_URL: z.string().url(),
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
  PUBLIC_URL: z.string().url().default('http://localhost:3000'),
  REDIS_URL: z.string().url(),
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

  return {
    api: {
      corsOrigin: parsed.CORS_ORIGIN,
      port: parsed.API_PORT ?? parsed.PORT ?? 3000,
      publicUrl: parsed.PUBLIC_URL,
    },
    database: {
      url: parsed.DATABASE_URL,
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
      url: parsed.REDIS_URL,
    },
    security: {
      dashboardSessionSecret: parsed.DASHBOARD_SESSION_SECRET,
    },
  };
}
