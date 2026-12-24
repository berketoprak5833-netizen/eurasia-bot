import { EmbedBuilder, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { replyEphemeral, replyPublic } from '../utils/responses.js';
export const managementCommands = [
    {
        category: 'management',
        cooldownSeconds: 10,
        data: new SlashCommandBuilder()
            .setName('management')
            .setDescription('Configure network management servers.')
            .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
            .addSubcommand((subcommand) => subcommand
            .setName('set')
            .setDescription('Mark a server as a management server.')
            .addBooleanOption((option) => option
            .setName('enabled')
            .setDescription('Whether this is a management server.')
            .setRequired(true))
            .addStringOption((option) => option
            .setName('guild_id')
            .setDescription('Optional server ID. Defaults to this server.')
            .setRequired(false)))
            .addSubcommand((subcommand) => subcommand.setName('list').setDescription('List management servers.')),
        requiredDiscordPermissions: [PermissionFlagsBits.ManageGuild],
        requiredRole: 'GLOBAL_ADMIN',
        async execute(interaction, context) {
            if (!interaction.inCachedGuild()) {
                await replyEphemeral(interaction, 'Management settings can only be used inside a server.');
                return;
            }
            const subcommand = interaction.options.getSubcommand();
            if (subcommand === 'set') {
                const guildId = interaction.options.getString('guild_id') ?? interaction.guildId;
                const guild = await context.client.guilds.fetch(guildId).catch(() => undefined);
                if (!guild) {
                    await replyEphemeral(interaction, 'I am not in that server, or the server ID is wrong.');
                    return;
                }
                const enabled = interaction.options.getBoolean('enabled', true);
                await context.services.analytics.setManagementServer({
                    guildId,
                    guildName: guild.name,
                    isManagement: enabled,
                });
                await context.services.auditLogs.record({
                    action: 'MANAGEMENT_SERVER_CONFIGURED',
                    actorDiscordId: interaction.user.id,
                    guildId: interaction.guildId,
                    metadata: {
                        enabled,
                        targetGuildId: guildId,
                    },
                });
                await context.services.logChannels.sendLog(interaction.guild, 'system', {
                    color: enabled ? 0x27ae60 : 0xf2c94c,
                    description: `<@${interaction.user.id}> ${enabled ? 'enabled' : 'disabled'} **${guild.name}** as a management server.`,
                    fields: [{ name: 'Server ID', value: guildId, inline: true }],
                    title: enabled ? 'Management server enabled' : 'Management server disabled',
                });
                await replyPublic(interaction, enabled
                    ? `Management server enabled: **${guild.name}**.`
                    : `Management server disabled: **${guild.name}**.`);
                return;
            }
            const servers = await context.services.analytics.listManagementServers();
            const embed = new EmbedBuilder()
                .setTitle('Management servers')
                .setColor(servers.length === 0 ? 0xf2c94c : 0x2f80ed)
                .setDescription(servers.length === 0
                ? 'No management servers are configured yet.'
                : servers
                    .map((server, index) => `**#${index + 1}** **${server.displayName}**\n\`${server.guildId}\``)
                    .join('\n\n'))
                .setTimestamp();
            await replyPublic(interaction, { embeds: [embed] });
        },
    },
];
//# sourceMappingURL=managementCommands.js.map