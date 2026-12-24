import { ChannelType, EmbedBuilder, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { isGuildTextChannel } from '../utils/discord.js';
import { replyEphemeral, replyPublic } from '../utils/responses.js';
import { normalizeCountryCode } from '../utils/text.js';
export const communityCommands = [
    {
        category: 'community',
        cooldownSeconds: 10,
        data: new SlashCommandBuilder()
            .setName('countries')
            .setDescription('Show country servers known to the network.')
            .addSubcommand((subcommand) => subcommand.setName('list').setDescription('List all known country servers.'))
            .addSubcommand((subcommand) => subcommand
            .setName('set')
            .setDescription('Set the country profile for a server.')
            .addStringOption((option) => option
            .setName('country_code')
            .setDescription('Two-letter code, for example TR, DE, or US.')
            .setMinLength(2)
            .setMaxLength(2)
            .setRequired(true))
            .addStringOption((option) => option
            .setName('country_name')
            .setDescription('Country name, for example Turkey.')
            .setMaxLength(80)
            .setRequired(true))
            .addStringOption((option) => option
            .setName('display_name')
            .setDescription('Network display name, for example EurAsia Turkey.')
            .setMaxLength(120)
            .setRequired(true))
            .addStringOption((option) => option
            .setName('guild_id')
            .setDescription('Optional server ID. Defaults to this server.')
            .setRequired(false)))
            .addSubcommand((subcommand) => subcommand
            .setName('clear')
            .setDescription('Clear the country profile for a server.')
            .addStringOption((option) => option
            .setName('guild_id')
            .setDescription('Optional server ID. Defaults to this server.')
            .setRequired(false))),
        requiredRole: 'HELPER',
        async execute(interaction, context) {
            if (!interaction.inCachedGuild()) {
                await replyEphemeral(interaction, 'Country settings can only be used inside a server.');
                return;
            }
            const subcommand = interaction.options.getSubcommand();
            if (subcommand === 'set') {
                const allowed = await context.services.roleSync.assertMemberRole(interaction.member, 'COUNTRY_ADMIN');
                if (!allowed) {
                    await replyEphemeral(interaction, 'You need the country admin network role for this.');
                    return;
                }
                const countryCode = normalizeCountryCode(interaction.options.getString('country_code', true));
                if (!countryCode) {
                    await replyEphemeral(interaction, 'Use a real two-letter country code like TR, DE, or US.');
                    return;
                }
                const countryName = interaction.options.getString('country_name', true);
                const displayName = interaction.options.getString('display_name', true);
                const guildId = interaction.options.getString('guild_id') ?? interaction.guildId;
                const guild = await context.client.guilds.fetch(guildId).catch(() => undefined);
                if (!guild) {
                    await replyEphemeral(interaction, 'I am not in that server, or the server ID is wrong.');
                    return;
                }
                await context.services.analytics.setCountryServerProfile({
                    countryCode,
                    countryName,
                    displayName,
                    guildId,
                    guildName: guild.name,
                    isMain: context.config.discord.mainGuildId === guildId,
                });
                await context.services.auditLogs.record({
                    action: 'CONFIG_UPDATED',
                    actorDiscordId: interaction.user.id,
                    guildId: interaction.guildId,
                    metadata: {
                        countryCode,
                        countryName,
                        displayName,
                        targetGuildId: guildId,
                    },
                });
                await context.services.logChannels.sendLog(interaction.guild, 'system', {
                    color: 0x27ae60,
                    description: `<@${interaction.user.id}> mapped **${displayName}** to **${countryCode}**.`,
                    fields: [
                        { name: 'Country', value: countryName, inline: true },
                        { name: 'Server', value: `\`${guildId}\``, inline: true },
                    ],
                    title: 'Country profile saved',
                });
                await replyPublic(interaction, `Country profile saved: **${countryCode}** - ${countryName} - ${displayName}.`);
                return;
            }
            if (subcommand === 'clear') {
                const allowed = await context.services.roleSync.assertMemberRole(interaction.member, 'COUNTRY_ADMIN');
                if (!allowed) {
                    await replyEphemeral(interaction, 'You need the country admin network role for this.');
                    return;
                }
                const guildId = interaction.options.getString('guild_id') ?? interaction.guildId;
                await context.services.analytics.clearCountryServerProfile({ guildId });
                await context.services.auditLogs.record({
                    action: 'CONFIG_UPDATED',
                    actorDiscordId: interaction.user.id,
                    guildId: interaction.guildId,
                    metadata: {
                        clearedCountryProfile: true,
                        targetGuildId: guildId,
                    },
                });
                await context.services.logChannels.sendLog(interaction.guild, 'system', {
                    color: 0xf2c94c,
                    description: `<@${interaction.user.id}> cleared the country profile for \`${guildId}\`.`,
                    title: 'Country profile cleared',
                });
                await replyPublic(interaction, `Country profile cleared for \`${guildId}\`.`);
                return;
            }
            const countries = await context.services.analytics.listCountryServers();
            const embed = new EmbedBuilder()
                .setTitle('Network countries')
                .setColor(0x2f80ed)
                .setDescription(countries.length === 0
                ? 'No country servers are tracked yet.'
                : countries
                    .map((server) => {
                    const country = server.countryCode
                        ? `${server.countryCode} - ${server.countryName ?? 'Unnamed country'}`
                        : 'No country code';
                    const members = server.memberCount === null
                        ? 'members not snapshotted'
                        : `${server.memberCount} members`;
                    return `**${country}** - ${server.displayName} - \`${server.guildId}\` (${members})`;
                })
                    .slice(0, 30)
                    .join('\n'))
                .setTimestamp();
            await replyPublic(interaction, { embeds: [embed] });
        },
    },
    {
        category: 'community',
        cooldownSeconds: 10,
        data: new SlashCommandBuilder()
            .setName('qotd')
            .setDescription('Manage question of the day posts.')
            .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
            .addSubcommand((subcommand) => subcommand
            .setName('post')
            .setDescription('Post a question of the day.')
            .addChannelOption((option) => option
            .setName('channel')
            .setDescription('Channel where QOTD will be posted.')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
            .setRequired(true))
            .addStringOption((option) => option
            .setName('question')
            .setDescription('The question.')
            .setMaxLength(500)
            .setRequired(true)))
            .addSubcommand((subcommand) => subcommand
            .setName('close')
            .setDescription('Close the latest open QOTD.')
            .addChannelOption((option) => option
            .setName('channel')
            .setDescription('Only close the latest QOTD in this channel.')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
            .setRequired(false)))
            .addSubcommand((subcommand) => subcommand.setName('list').setDescription('List recent QOTD posts.')),
        requiredDiscordPermissions: [PermissionFlagsBits.ManageMessages],
        requiredRole: 'COUNTRY_ADMIN',
        async execute(interaction, context) {
            if (!interaction.inCachedGuild()) {
                await replyEphemeral(interaction, 'QOTD can only be used inside a server.');
                return;
            }
            const subcommand = interaction.options.getSubcommand();
            if (subcommand === 'post') {
                const selectedChannel = interaction.options.getChannel('channel', true);
                const channel = await interaction.guild.channels.fetch(selectedChannel.id);
                if (!isGuildTextChannel(channel)) {
                    await replyEphemeral(interaction, 'Choose a text or announcement channel.');
                    return;
                }
                const question = interaction.options.getString('question', true);
                const embed = new EmbedBuilder()
                    .setTitle('Question of the Day')
                    .setDescription(question)
                    .setColor(0xf2c94c)
                    .setFooter({ text: 'Reply in this channel with your answer.' })
                    .setTimestamp();
                const message = await channel.send({ embeds: [embed] });
                const qotdId = await context.services.qotd.recordPostedQuestion({
                    channelId: channel.id,
                    createdByDiscordId: interaction.user.id,
                    guildId: interaction.guildId,
                    messageId: message.id,
                    question,
                });
                await replyPublic(interaction, `QOTD posted: ${message.url}\nID: \`${qotdId}\``);
                await context.services.logChannels.sendLog(interaction.guild, 'system', {
                    color: 0xf2c94c,
                    description: `<@${interaction.user.id}> posted QOTD in <#${channel.id}>.`,
                    fields: [
                        { name: 'QOTD ID', value: qotdId, inline: true },
                        { name: 'Question', value: question },
                    ],
                    title: 'QOTD posted',
                });
                return;
            }
            if (subcommand === 'close') {
                const channel = interaction.options.getChannel('channel');
                const closedId = await context.services.qotd.closeLatest({
                    closedByDiscordId: interaction.user.id,
                    guildId: interaction.guildId,
                    ...(channel ? { channelId: channel.id } : {}),
                });
                await replyPublic(interaction, closedId ? `Closed QOTD: \`${closedId}\`` : 'No open QOTD was found.');
                await context.services.logChannels.sendLog(interaction.guild, 'system', {
                    color: closedId ? 0x27ae60 : 0x828282,
                    description: closedId
                        ? `<@${interaction.user.id}> closed QOTD \`${closedId}\`.`
                        : `<@${interaction.user.id}> tried to close QOTD, but none was open.`,
                    title: closedId ? 'QOTD closed' : 'QOTD close skipped',
                });
                return;
            }
            const recent = await context.services.qotd.listRecent(interaction.guildId);
            await replyPublic(interaction, recent.length === 0
                ? 'No QOTD posts yet.'
                : recent
                    .map((qotd) => `\`${qotd.id}\` - ${qotd.status} - <#${qotd.channelId}> - ${qotd.question.slice(0, 80)}`)
                    .join('\n'));
        },
    },
];
//# sourceMappingURL=communityCommands.js.map