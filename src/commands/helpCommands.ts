import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';

import type { CommandDefinition } from '../types/command.js';
import { replyPublic } from '../utils/responses.js';

const commandGroups = [
  {
    name: 'Setup',
    value:
      '`/platform status`, `/platform setupcheck`, `/set logs category`, `/staffroles`, `/countries`, `/management`, `/welcome`',
  },
  {
    name: 'Moderation',
    value: '`/gban`, `/gunban`, `/gmute`, `/warn`, `/lookup`',
  },
  {
    name: 'Community',
    value: '`/ticket`, `/application`, `/qotd`, `/verify`, `/roblox`, `/ai`',
  },
  {
    name: 'Analytics',
    value:
      '`/networkstats`, `/countrystats`, `/missingmembers`, `/staffleaderboard`, `/staffstats`',
  },
  {
    name: 'Economy',
    value:
      '`/economy profile`, `/economy leaderboard`, `/economy sources`, `/economy shop`, `/economy buy`, `/economy payout`',
  },
  {
    name: 'Messaging',
    value: '`/say`, `/embed`, `/editmessage`, `/deletemessage`',
  },
] as const;

export const helpCommands: readonly CommandDefinition[] = [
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
        .setDescription(
          'Start with `/platform setupcheck`, then configure anything marked WARN or FAIL.',
        )
        .addFields([...commandGroups])
        .setFooter({ text: 'Most admin commands require configured staff roles.' })
        .setTimestamp();

      await replyPublic(interaction, { embeds: [embed] });
    },
  },
];
