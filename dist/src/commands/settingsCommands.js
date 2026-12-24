import { ChannelType, EmbedBuilder, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { logChannelDefinitions } from '../services/logChannelService.js';
import { isGuildTextChannel } from '../utils/discord.js';
import { replyEphemeral, replyPublic } from '../utils/responses.js';
const logTypeChoices = logChannelDefinitions.map((definition) => ({
    name: definition.key,
    value: definition.key,
}));
export const settingsCommands = [
    {
        category: 'settings',
        cooldownSeconds: 20,
        data: new SlashCommandBuilder()
            .setName('set')
            .setDescription('Configure server systems.')
            .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
            .addSubcommandGroup((group) => group
            .setName('logs')
            .setDescription('Configure server logging.')
            .addSubcommand((subcommand) => subcommand.setName('show').setDescription('Show the current log-channel setup.'))
            .addSubcommand((subcommand) => subcommand
            .setName('category')
            .setDescription('Create and save a full log-channel category.')
            .addStringOption((option) => option
            .setName('name')
            .setDescription('Category name.')
            .setMaxLength(80)
            .setRequired(false)))
            .addSubcommand((subcommand) => subcommand
            .setName('channel')
            .setDescription('Map one log type to an existing channel.')
            .addStringOption((option) => option
            .setName('type')
            .setDescription('Log type.')
            .setRequired(true)
            .addChoices(...logTypeChoices))
            .addChannelOption((option) => option
            .setName('channel')
            .setDescription('Channel for this log type.')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
            .setRequired(true)))),
        requiredDiscordPermissions: [PermissionFlagsBits.ManageGuild],
        requiredRole: 'COUNTRY_ADMIN',
        async execute(interaction, context) {
            if (!interaction.inCachedGuild()) {
                await replyEphemeral(interaction, 'Settings can only be changed inside a server.');
                return;
            }
            const group = interaction.options.getSubcommandGroup();
            const subcommand = interaction.options.getSubcommand();
            if (group === 'logs' && subcommand === 'category') {
                const result = await context.services.logChannels.setupCategory({
                    actorDiscordId: interaction.user.id,
                    guild: interaction.guild,
                    ...(interaction.options.getString('name')
                        ? { categoryName: interaction.options.getString('name', true) }
                        : {}),
                });
                const embed = new EmbedBuilder()
                    .setTitle('Log channels ready')
                    .setColor(0x27ae60)
                    .setDescription(`Created/saved log category <#${result.categoryId}>.`)
                    .addFields(Object.entries(result.channels).map(([type, channelId]) => ({
                    inline: true,
                    name: type,
                    value: `<#${channelId}>`,
                })))
                    .setFooter({ text: `${result.createdChannels} new channel(s) created.` })
                    .setTimestamp();
                await replyPublic(interaction, { embeds: [embed] });
                return;
            }
            if (group === 'logs' && subcommand === 'channel') {
                const selectedChannel = interaction.options.getChannel('channel', true);
                const channel = await interaction.guild.channels.fetch(selectedChannel.id);
                if (!isGuildTextChannel(channel)) {
                    await replyEphemeral(interaction, 'Choose a text or announcement channel.');
                    return;
                }
                const type = interaction.options.getString('type', true);
                await context.services.logChannels.setChannel({
                    actorDiscordId: interaction.user.id,
                    channel,
                    guild: interaction.guild,
                    type,
                });
                await replyPublic(interaction, `**${type}** logs will now go to <#${channel.id}>.`);
                return;
            }
            if (group === 'logs' && subcommand === 'show') {
                const config = await context.services.logChannels.getConfig(interaction.guildId);
                const definitions = context.services.logChannels.listDefinitions();
                const embed = new EmbedBuilder()
                    .setTitle('Log channel setup')
                    .setColor(config ? 0x27ae60 : 0xf2c94c)
                    .setDescription(config
                    ? `Category: <#${config.categoryId}>`
                    : 'No log setup found yet. Run `/set logs category` first.')
                    .addFields(definitions.map((definition) => ({
                    inline: true,
                    name: definition.key,
                    value: config?.channels[definition.key]
                        ? `<#${config.channels[definition.key]}>`
                        : 'Not set',
                })))
                    .setTimestamp();
                await replyPublic(interaction, { embeds: [embed] });
                return;
            }
            await replyEphemeral(interaction, 'Unknown settings command.');
        },
    },
];
//# sourceMappingURL=settingsCommands.js.map