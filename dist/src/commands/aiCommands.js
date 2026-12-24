import { ChannelType, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { deferPublic, replyEphemeral, replyPublic } from '../utils/responses.js';
export const aiCommands = [
    {
        category: 'ai',
        cooldownSeconds: 10,
        data: new SlashCommandBuilder()
            .setName('ai')
            .setDescription('Configure AI chat channels.')
            .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
            .addSubcommand((subcommand) => subcommand
            .setName('enable')
            .setDescription('Allow the bot to chat naturally in a channel.')
            .addChannelOption((option) => option
            .setName('channel')
            .setDescription('AI chat channel.')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(true))
            .addStringOption((option) => option
            .setName('persona')
            .setDescription('Optional channel-specific AI personality.')
            .setMaxLength(900)
            .setRequired(false)))
            .addSubcommand((subcommand) => subcommand
            .setName('disable')
            .setDescription('Disable AI chat in a channel.')
            .addChannelOption((option) => option
            .setName('channel')
            .setDescription('AI chat channel.')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(true)))
            .addSubcommand((subcommand) => subcommand.setName('list').setDescription('List configured AI channels.'))
            .addSubcommand((subcommand) => subcommand.setName('test').setDescription('Test the configured AI provider.')),
        requiredDiscordPermissions: [PermissionFlagsBits.ManageGuild],
        requiredRole: 'GLOBAL_ADMIN',
        async execute(interaction, context) {
            if (!interaction.inCachedGuild()) {
                await replyEphemeral(interaction, 'AI channels can only be configured inside a server.');
                return;
            }
            const subcommand = interaction.options.getSubcommand();
            if (subcommand === 'enable') {
                const channel = interaction.options.getChannel('channel', true);
                const persona = interaction.options.getString('persona');
                await context.services.ai.enableChannel({
                    channelId: channel.id,
                    createdByDiscordId: interaction.user.id,
                    guildId: interaction.guildId,
                    ...(persona ? { persona } : {}),
                });
                await context.services.logChannels.sendLog(interaction.guild, 'ai', {
                    color: 0x27ae60,
                    description: `<@${interaction.user.id}> enabled AI chat in <#${channel.id}>.`,
                    fields: [
                        { name: 'Provider', value: context.config.ai.provider, inline: true },
                        { name: 'Model', value: context.config.ai.model, inline: true },
                    ],
                    title: 'AI channel enabled',
                });
                await replyPublic(interaction, context.services.ai.isReady()
                    ? `AI chat enabled in <#${channel.id}>.`
                    : `AI chat channel saved for <#${channel.id}>, but AI is not active until AI_ENABLED=true and the provider API key are set.`);
                return;
            }
            if (subcommand === 'disable') {
                const channel = interaction.options.getChannel('channel', true);
                await context.services.ai.disableChannel({
                    channelId: channel.id,
                    guildId: interaction.guildId,
                    updatedByDiscordId: interaction.user.id,
                });
                await context.services.logChannels.sendLog(interaction.guild, 'ai', {
                    color: 0xeb5757,
                    description: `<@${interaction.user.id}> disabled AI chat in <#${channel.id}>.`,
                    title: 'AI channel disabled',
                });
                await replyPublic(interaction, `AI chat disabled in <#${channel.id}>.`);
                return;
            }
            if (subcommand === 'test') {
                await deferPublic(interaction);
                const result = await context.services.ai.testConnection();
                await interaction.editReply(result.message);
                return;
            }
            const channels = await context.services.ai.listChannels(interaction.guildId);
            await replyPublic(interaction, channels.length === 0
                ? 'No AI channels configured.'
                : channels
                    .map((channel) => `${channel.enabled ? 'ON' : 'OFF'} <#${channel.channelId}> - cooldown ${channel.cooldownSeconds}s`)
                    .join('\n'));
        },
    },
];
//# sourceMappingURL=aiCommands.js.map