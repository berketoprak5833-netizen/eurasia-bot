import { ChannelType, EmbedBuilder, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { isGuildTextChannel } from '../utils/discord.js';
import { replyEphemeral, replyPublic } from '../utils/responses.js';
const defaultWelcome = 'Welcome {user} to {server}.';
const defaultGoodbye = '{user} left {server}.';
export const welcomeCommands = [
    {
        category: 'community',
        cooldownSeconds: 10,
        data: new SlashCommandBuilder()
            .setName('welcome')
            .setDescription('Configure welcome and goodbye channels.')
            .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
            .addSubcommand((subcommand) => subcommand
            .setName('set')
            .setDescription('Set the welcome channel and message.')
            .addChannelOption((option) => option
            .setName('channel')
            .setDescription('Welcome channel.')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
            .setRequired(true))
            .addStringOption((option) => option
            .setName('message')
            .setDescription('Use {user} and {server}.')
            .setMaxLength(1000)
            .setRequired(false)))
            .addSubcommand((subcommand) => subcommand
            .setName('goodbye')
            .setDescription('Set the goodbye channel and message.')
            .addChannelOption((option) => option
            .setName('channel')
            .setDescription('Goodbye channel.')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
            .setRequired(true))
            .addStringOption((option) => option
            .setName('message')
            .setDescription('Use {user} and {server}.')
            .setMaxLength(1000)
            .setRequired(false)))
            .addSubcommand((subcommand) => subcommand.setName('show').setDescription('Show the current welcome configuration.')),
        requiredDiscordPermissions: [PermissionFlagsBits.ManageGuild],
        requiredRole: 'COUNTRY_ADMIN',
        async execute(interaction, context) {
            if (!interaction.inCachedGuild()) {
                await replyEphemeral(interaction, 'Welcome settings can only be used inside a server.');
                return;
            }
            const subcommand = interaction.options.getSubcommand();
            if (subcommand === 'set') {
                const selectedChannel = interaction.options.getChannel('channel', true);
                const channel = await interaction.guild.channels.fetch(selectedChannel.id);
                if (!isGuildTextChannel(channel)) {
                    await replyEphemeral(interaction, 'Choose a text or announcement channel.');
                    return;
                }
                const message = interaction.options.getString('message') ?? defaultWelcome;
                await context.services.welcomes.setWelcome({
                    channelId: channel.id,
                    guildId: interaction.guildId,
                    message,
                    updatedByDiscordId: interaction.user.id,
                });
                await context.services.auditLogs.record({
                    action: 'CONFIG_UPDATED',
                    actorDiscordId: interaction.user.id,
                    guildId: interaction.guildId,
                    metadata: {
                        channelId: channel.id,
                        type: 'welcome',
                    },
                });
                await context.services.logChannels.sendLog(interaction.guild, 'system', {
                    color: 0x27ae60,
                    description: `<@${interaction.user.id}> set welcome messages to <#${channel.id}>.`,
                    title: 'Welcome channel configured',
                });
                await replyPublic(interaction, `Welcome messages will go to <#${channel.id}>.`);
                return;
            }
            if (subcommand === 'goodbye') {
                const selectedChannel = interaction.options.getChannel('channel', true);
                const channel = await interaction.guild.channels.fetch(selectedChannel.id);
                if (!isGuildTextChannel(channel)) {
                    await replyEphemeral(interaction, 'Choose a text or announcement channel.');
                    return;
                }
                const message = interaction.options.getString('message') ?? defaultGoodbye;
                await context.services.welcomes.setGoodbye({
                    channelId: channel.id,
                    guildId: interaction.guildId,
                    message,
                    updatedByDiscordId: interaction.user.id,
                });
                await context.services.auditLogs.record({
                    action: 'CONFIG_UPDATED',
                    actorDiscordId: interaction.user.id,
                    guildId: interaction.guildId,
                    metadata: {
                        channelId: channel.id,
                        type: 'goodbye',
                    },
                });
                await context.services.logChannels.sendLog(interaction.guild, 'system', {
                    color: 0xeb5757,
                    description: `<@${interaction.user.id}> set goodbye messages to <#${channel.id}>.`,
                    title: 'Goodbye channel configured',
                });
                await replyPublic(interaction, `Goodbye messages will go to <#${channel.id}>.`);
                return;
            }
            const config = await context.services.welcomes.getWelcomeConfig(interaction.guildId);
            const embed = new EmbedBuilder()
                .setTitle('Welcome configuration')
                .setColor(0x2f80ed)
                .addFields({
                name: 'Welcome channel',
                value: config.welcomeChannelId ? `<#${config.welcomeChannelId}>` : 'system channel',
                inline: true,
            }, {
                name: 'Goodbye channel',
                value: config.goodbyeChannelId ? `<#${config.goodbyeChannelId}>` : 'system channel',
                inline: true,
            }, { name: 'Welcome message', value: config.welcome ?? defaultWelcome }, { name: 'Goodbye message', value: config.goodbye ?? defaultGoodbye })
                .setTimestamp();
            await replyPublic(interaction, { embeds: [embed] });
        },
    },
];
//# sourceMappingURL=welcomeCommands.js.map