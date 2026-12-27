import { timingSafeEqual } from 'node:crypto';
import { SlashCommandBuilder } from 'discord.js';
import { replyEphemeral } from './utils/responses.js';
const nations = ['Turkey', 'Georgia', 'Russia', 'Kurdistan'];
const key = (name) => 'eab:9622494262:treasury:' + name;
export const treasuryCommand = {
    category: 'roblox',
    cooldownSeconds: 10,
    data: new SlashCommandBuilder()
        .setName('eab-wealth')
        .setDescription('Set a national treasury in EurAsia Borders. Owner only.')
        .addStringOption((o) => o.setName('country').setDescription('Treasury').setRequired(true)
        .addChoices(...nations.map((name) => ({ name, value: name }))))
        .addIntegerOption((o) => o.setName('balance').setDescription('New total, not a payment')
        .setRequired(true).setMinValue(0).setMaxValue(1000000000)),
    async execute(i, ctx) {
        if (process.env.EAB_BRIDGE_ENABLED !== 'true' || !i.guildId || i.guildId !== process.env.EAB_GUILD_ID ||
            i.user.id !== process.env.EAB_OWNER_ID || (process.env.EAB_BRIDGE_KEY?.length ?? 0) < 32) {
            await replyEphemeral(i, 'Treasury access denied or bridge disabled.');
            return;
        }
        const country = i.options.getString('country', true);
        const balance = i.options.getInteger('balance', true);
        if (!nations.includes(country) || !Number.isSafeInteger(balance) || balance < 0 || balance > 1e9)
            return;
        const at = Date.now();
        await ctx.redis.set(key(country), JSON.stringify({ country, balance, at, id: i.id }), 'EX', 300);
        ctx.logger.info({ country, balance, at, actor: i.user.id }, 'EAB treasury requested');
        await replyEphemeral(i, 'Queued for five minutes. The latest request per country wins. Check the game audit for confirmation.');
    },
};
const weatherKey = 'eab:9622494262:weather';
const skies = ['Sunny', 'Overcast', 'Cloudy', 'Rain', 'Thunder', 'Snow', 'Hail', 'Sunny_Raining'];
export const weatherCommand = {
    category: 'roblox',
    cooldownSeconds: 10,
    data: new SlashCommandBuilder()
        .setName('eab-weather')
        .setDescription('Change the weather in connected EurAsia Borders servers. Owner only.')
        .addStringOption((o) => o.setName('weather').setDescription('Weather preset').setRequired(true)
        .addChoices(...skies.map((name) => ({ name, value: name })))),
    async execute(i, ctx) {
        if (!i.guildId || i.guildId !== process.env.EAB_GUILD_ID || i.user.id !== process.env.EAB_OWNER_ID ||
            process.env.EAB_BRIDGE_ENABLED !== 'true' || (process.env.EAB_BRIDGE_KEY?.length ?? 0) < 32) {
            await replyEphemeral(i, 'Weather access denied or bridge disabled.');
            return;
        }
        const name = i.options.getString('weather', true);
        if (!skies.includes(name))
            return;
        const event = { name, at: Date.now(), actor: i.user.id };
        await ctx.redis.set(weatherKey, JSON.stringify(event), 'EX', 120);
        ctx.logger.info(event, 'EAB weather requested');
        await replyEphemeral(i, 'Queued for two minutes. Check the game audit for confirmation.');
    },
};
export function attachEab(app, client, redis) {
    app.post('/api/eab/sync', async (req, res) => {
        const secret = Buffer.from(process.env.EAB_BRIDGE_KEY ?? '');
        const token = Buffer.from(req.get('x-eab-key') ?? '');
        if (process.env.EAB_BRIDGE_ENABLED !== 'true' || secret.length < 32 || secret.length !== token.length || !timingSafeEqual(secret, token)) {
            res.sendStatus(403);
            return;
        }
        res.set('Cache-Control', 'no-store');
        try {
            const events = req.body?.events;
            if (Array.isArray(events) && events.length) {
                const channel = await client.channels.fetch(process.env.EAB_LOG_CHANNEL_ID ?? '');
                if (!channel || !channel.isSendable() || !('guildId' in channel) ||
                    channel.guildId !== process.env.EAB_GUILD_ID) {
                    res.sendStatus(503);
                    return;
                }
                const content = events.slice(0, 8).filter((v) => typeof v === 'string')
                    .map((v) => v.replace(/[\r\n]/g, ' ').slice(0, 220)).join('\n');
                if (content)
                    await channel.send({ content, allowedMentions: { parse: [] } });
            }
            const changes = await Promise.all(nations.map(async (n) => {
                const raw = await redis.get(key(n));
                return typeof raw === 'string' ? JSON.parse(raw) : raw;
            }));
            const value = await redis.get(weatherKey);
            const weather = typeof value === 'string' ? JSON.parse(value) : value;
            res.json({ changes: changes.filter(Boolean), weather });
        }
        catch {
            res.sendStatus(503);
        }
    });
}
