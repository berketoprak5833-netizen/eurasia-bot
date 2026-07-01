import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';

import type { CommandDefinition } from '../types/command.js';
import { replyPublic } from '../utils/responses.js';

export const staffCommands: readonly CommandDefinition[] = [
  {
    category: 'staff',
    data: new SlashCommandBuilder()
      .setName('staffstats')
      .setDescription('Show staff activity statistics.')
      .addUserOption((option) =>
        option.setName('user').setDescription('Staff member.').setRequired(false),
      )
      .addIntegerOption((option) =>
        option
          .setName('days')
          .setDescription('Lookback window in days.')
          .setMinValue(1)
          .setMaxValue(365)
          .setRequired(false),
      ),
    requiredRole: 'HELPER',
    async execute(interaction, context) {
      const user = interaction.options.getUser('user') ?? interaction.user;
      const days = interaction.options.getInteger('days') ?? 30;
      const stats = await context.services.staff.getStats(user.id, days);
      const embed = new EmbedBuilder()
        .setTitle(`Staff stats: ${user.tag}`)
        .setColor(0x9b51e0)
        .addFields(
          { name: 'Actions', value: String(stats.actions), inline: true },
          { name: 'Points', value: String(stats.points), inline: true },
          {
            name: 'Average',
            value:
              stats.actions > 0 ? `${(stats.points / stats.actions).toFixed(1)} pts/action` : '0',
            inline: true,
          },
          {
            name: 'Breakdown',
            value:
              stats.byType
                .map((entry) => `**${formatActionType(entry.actionType)}**: ${entry.count}`)
                .join('\n') || 'No activity in this window.',
          },
        )
        .setTimestamp();

      await replyPublic(interaction, { embeds: [embed] });
    },
  },
  {
    category: 'staff',
    data: new SlashCommandBuilder()
      .setName('staffleaderboard')
      .setDescription('Show the staff activity leaderboard.')
      .addIntegerOption((option) =>
        option
          .setName('days')
          .setDescription('Lookback window in days.')
          .setMinValue(1)
          .setMaxValue(365)
          .setRequired(false),
      ),
    requiredRole: 'HELPER',
    async execute(interaction, context) {
      const days = interaction.options.getInteger('days') ?? 30;
      const leaderboard = await context.services.staff.getLeaderboard(days);
      const totalPoints = leaderboard.reduce((total, entry) => total + entry.points, 0);
      const totalActions = leaderboard.reduce((total, entry) => total + entry.actions, 0);
      const embed = new EmbedBuilder()
        .setTitle(`Staff leaderboard (${days}d)`)
        .setColor(0x9b51e0)
        .setDescription(
          leaderboard
            .map(
              (entry, index) =>
                `**#${index + 1}** <@${entry.staffDiscordId}>\n${entry.points} points | ${entry.actions} actions | ${share(
                  entry.points,
                  totalPoints,
                )}`,
            )
            .join('\n') || 'No staff activity in this window.',
        )
        .addFields(
          { name: 'Tracked staff', value: String(leaderboard.length), inline: true },
          { name: 'Total points', value: String(totalPoints), inline: true },
          { name: 'Total actions', value: String(totalActions), inline: true },
        )
        .setTimestamp();

      await replyPublic(interaction, { embeds: [embed] });
    },
  },
];

function formatActionType(value: string): string {
  return value
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function share(value: number, total: number): string {
  if (total <= 0) {
    return '0% share';
  }

  return `${Math.round((value / total) * 100)}% share`;
}
