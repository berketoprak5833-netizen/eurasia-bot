import type { ChatInputCommandInteraction, Client } from 'discord.js';
import type { Express, Request, Response } from 'express';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { attachEab, treasuryCommand } from '../src/eab.js';
import type { BotContext } from '../src/types/context.js';
import type { RedisClient } from '../src/database/redis.js';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('EAB bridge', () => {
  it('only queues bounded changes from the configured owner in the configured guild', async () => {
    vi.stubEnv('EAB_GUILD_ID', '100');
    vi.stubEnv('EAB_OWNER_ID', '150');
    vi.stubEnv('EAB_BRIDGE_KEY', 'a'.repeat(48));
    const set = vi.fn();
    const context = { redis: { set }, logger: { info: vi.fn() } } as unknown as BotContext;
    async function run(guildId: string, id: string, balance: number) {
      const interaction = {
        user: { id },
        guildId,
        id: '921',
        reply: vi.fn(),
        options: { getInteger: () => balance, getString: () => 'Georgia' },
      } as unknown as ChatInputCommandInteraction;
      await treasuryCommand.execute(interaction, context);
    }
    await run('100', '151', 100);
    await run('101', '150', 100);
    await run('100', '150', -1);
    expect(set).not.toHaveBeenCalled();
    await run('100', '150', 750);
    expect(set).toHaveBeenCalledWith(
      'eab:9622494262:treasury:Georgia',
      expect.stringContaining('"balance":750'),
      'EX',
      300,
    );
  });

  it('rejects invalid authentication and forwards logs without mentions', async () => {
    const secret = 'b'.repeat(48);
    vi.stubEnv('EAB_BRIDGE_KEY', secret);
    vi.stubEnv('EAB_GUILD_ID', '100');
    vi.stubEnv('EAB_LOG_CHANNEL_ID', '321');
    const send = vi.fn();
    const fetch = vi.fn(async () => ({ guildId: '100', isSendable: () => true, send }));
    const client = { channels: { fetch } } as unknown as Client;
    const get = vi.fn(async () => null);
    const redis = { get } as unknown as RedisClient;
    let handler!: (req: Request, res: Response) => Promise<void>;
    const app = {
      post: (_route: string, fn: typeof handler) => {
        handler = fn;
      },
    } as unknown as Express;
    attachEab(app, client, redis);
    const res = { sendStatus: vi.fn(), json: vi.fn(), set: vi.fn() };
    const call = (token: string) =>
      handler(
        { get: () => token, body: { events: ['@everyone'] } } as unknown as Request,
        res as unknown as Response,
      );
    await call('c'.repeat(48));
    expect(res.sendStatus).toHaveBeenCalledWith(403);
    expect(get).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
    await call(secret);
    expect(send).toHaveBeenCalledWith({ content: '@everyone', allowedMentions: { parse: [] } });
    expect(res.json).toHaveBeenCalledWith({ changes: [] });
  });
});
