import { EmbedBuilder, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { normalizeCountryCode } from '../utils/text.js';
import { deferPublic, replyEphemeral, replyPublic } from '../utils/responses.js';
export const analyticsCommands = [
    {
        category: 'analytics',
        data: new SlashCommandBuilder()
            .setName('countrystats')
            .setDescription('Show country server analytics.')
            .addStringOption((option) => option.setName('country').setDescription('Two-letter country code.').setRequired(false)),
        requiredRole: 'HELPER',
        async execute(interaction, context) {
            const countryCode = normalizeCountryCode(interaction.options.getString('country'));
            const stats = await context.services.analytics.getCountryStats(countryCode);
            const embed = new EmbedBuilder()
                .setTitle(countryCode ? `${countryCode} country stats` : 'Network country stats')
                .setColor(0x27ae60)
                .addFields({ name: 'Servers', value: String(stats.servers), inline: true }, { name: 'Tracked members', value: String(stats.members), inline: true }, { name: 'Joins 7d', value: String(stats.joins7d), inline: true }, { name: 'Leaves 7d', value: String(stats.leaves7d), inline: true })
                .setTimestamp();
            await replyPublic(interaction, { embeds: [embed] });
        },
    },
    {
        category: 'analytics',
        cooldownSeconds: 15,
        data: new SlashCommandBuilder()
            .setName('missingmembers')
            .setDescription('Find members present in a country server but missing from the main server.')
            .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
            .addStringOption((option) => option
            .setName('country')
            .setDescription('Two-letter country code. Defaults to this server if empty.')
            .setMinLength(2)
            .setMaxLength(2)
            .setRequired(false))
            .addStringOption((option) => option
            .setName('country_server')
            .setDescription('Optional Discord guild ID of the country server.')
            .setRequired(false)),
        requiredDiscordPermissions: [PermissionFlagsBits.ManageGuild],
        requiredRole: 'COUNTRY_ADMIN',
        async execute(interaction, context) {
            const mainGuildId = context.config.discord.mainGuildId;
            if (!mainGuildId) {
                await replyEphemeral(interaction, 'MAIN_GUILD_ID is not configured.');
                return;
            }
            const countryCode = normalizeCountryCode(interaction.options.getString('country'));
            let countryGuildId = interaction.options.getString('country_server') ?? undefined;
            let countryName = countryGuildId ?? 'this country server';
            if (!countryGuildId && countryCode) {
                const countryServer = await context.services.analytics.findCountryServerByCode(countryCode);
                if (!countryServer) {
                    await replyEphemeral(interaction, `No active server is configured for country code **${countryCode}**. Use \`/countries set\` first.`);
                    return;
                }
                countryGuildId = countryServer.guildId;
                countryName = countryServer.displayName;
            }
            if (!countryGuildId) {
                if (!interaction.inCachedGuild()) {
                    await replyEphemeral(interaction, 'Run this inside a country server, or pass a country code/server ID.');
                    return;
                }
                const countries = await context.services.analytics.listCountryServers();
                const currentServer = countries.find((server) => server.guildId === interaction.guildId);
                if (currentServer?.isMain) {
                    await replyEphemeral(interaction, 'Run this inside a country server, or use the country option from the main server.');
                    return;
                }
                countryGuildId = interaction.guildId;
                countryName = currentServer?.displayName ?? interaction.guild.name;
            }
            await deferPublic(interaction);
            const missing = await context.services.analytics
                .findMissingMembersDetailed(context.client, countryGuildId, mainGuildId)
                .catch(async (error) => {
                context.logger.warn({ error, countryGuildId, mainGuildId }, 'Failed to find missing country members');
                await interaction.editReply('I could not read the member lists. Make sure the bot is in both servers and Server Members Intent is enabled.');
                return undefined;
            });
            if (!missing) {
                return;
            }
            const embed = new EmbedBuilder()
                .setTitle(`Missing members: ${countryName}`)
                .setColor(missing.length === 0 ? 0x27ae60 : 0xf2c94c)
                .setDescription(missing.length === 0
                ? 'Every non-bot member from this country server is also in the main server.'
                : missing
                    .slice(0, 20)
                    .map((member, index) => `**#${index + 1}** <@${member.discordId}> - ${member.displayName}\nJoined country: ${member.countryJoinedAt ? formatDiscordTime(member.countryJoinedAt) : 'unknown'} | Account: ${formatDiscordTime(member.accountCreatedAt)}`)
                    .join('\n'))
                .addFields({ name: 'Missing total', value: String(missing.length), inline: true }, { name: 'Shown', value: String(Math.min(missing.length, 20)), inline: true }, { name: 'Main server', value: `\`${mainGuildId}\``, inline: true })
                .setFooter({
                text: missing.length > 20
                    ? `${missing.length - 20} more missing members not shown.`
                    : 'Sorted by oldest country-server join date.',
            })
                .setTimestamp();
            await interaction.editReply({ embeds: [embed] });
        },
    },
    {
        category: 'analytics',
        data: new SlashCommandBuilder().setName('networkstats').setDescription('Show network totals.'),
        requiredRole: 'HELPER',
        async execute(interaction, context) {
            const stats = await context.services.analytics.getNetworkStats(context.client);
            const embed = new EmbedBuilder()
                .setTitle('Network stats')
                .setColor(0x2f80ed)
                .addFields({ name: 'Guilds', value: String(stats.guilds), inline: true }, { name: 'Approx. members', value: String(stats.membersApproximate), inline: true }, { name: 'Active global bans', value: String(stats.activeGlobalBans), inline: true }, { name: 'Open tickets', value: String(stats.openTickets), inline: true })
                .setTimestamp();
            await replyPublic(interaction, { embeds: [embed] });
        },
    },
];
function formatDiscordTime(date) {
    return `<t:${Math.floor(date.getTime() / 1000)}:R>`;
}
//# sourceMappingURL=analyticsCommands.js.map