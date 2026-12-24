import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import { replyPublic } from '../utils/responses.js';
const commandGroups = [
    {
        name: 'Setup',
        value: '`/platform guide`, `/platform setupcheck`, `/platform refresh`, `/set logs category`, `/set logs show`, `/staffroles`, `/countries`, `/management`, `/welcome`',
    },
    {
        name: 'Moderation',
        value: '`/gban`, `/gunban`, `/gmute`, `/warn`, `/lookup`',
    },
    {
        name: 'Community',
        value: '`/ticket panel`, `/ticket list`, `/application`, `/qotd`, `/verify`, `/roblox`, `/ai`',
    },
    {
        name: 'Analytics',
        value: '`/networkstats`, `/countrystats`, `/missingmembers`, `/staffleaderboard`, `/staffstats`',
    },
    {
        name: 'Economy',
        value: '`/economy profile`, `/economy leaderboard`, `/economy sources`, `/economy shop`, `/economy buy`, `/economy payout`',
    },
    {
        name: 'Messaging',
        value: '`/say`, `/embed`, `/editmessage`, `/deletemessage`',
    },
    {
        name: 'Admin Tools',
        value: '`/audit recent`, `/backup create`, `/rolesync`, `/set logs channel`',
    },
];
export const helpCommands = [
    {
        category: 'help',
        cooldownSeconds: 10,
        data: new SlashCommandBuilder()
            .setName('help')
            .setDescription('Show the main bot commands and setup flow.'),
        async execute(interaction) {
            const embed = new EmbedBuilder()
                .setTitle('EurAsia Bot Help')
                .setColor(0x2f80ed)
                .setDescription('Start with `/platform setupcheck`, then configure anything marked WARN or FAIL.')
                .addFields([...commandGroups])
                .setFooter({ text: 'Most admin commands require configured staff roles.' })
                .setTimestamp();
            await replyPublic(interaction, { embeds: [embed] });
        },
    },
];
//# sourceMappingURL=helpCommands.js.map