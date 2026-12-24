import { EmbedBuilder, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { replyEphemeral, replyPublic } from '../utils/responses.js';
export const staffRoleCommands = [
    {
        category: 'roles',
        cooldownSeconds: 10,
        data: new SlashCommandBuilder()
            .setName('staffroles')
            .setDescription('Choose which Discord roles count as network staff roles.')
            .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
            .addSubcommand((subcommand) => subcommand
            .setName('set')
            .setDescription('Map a Discord role to a staff level.')
            .addRoleOption((option) => option.setName('role').setDescription('Discord role to map.').setRequired(true))
            .addStringOption((option) => option
            .setName('level')
            .setDescription('Network staff level.')
            .setRequired(true)
            .addChoices({ name: 'Network Owner', value: 'NETWORK_OWNER' }, { name: 'Global Admin', value: 'GLOBAL_ADMIN' }, { name: 'Country Admin', value: 'COUNTRY_ADMIN' }, { name: 'Moderator', value: 'MODERATOR' }, { name: 'Helper', value: 'HELPER' })))
            .addSubcommand((subcommand) => subcommand
            .setName('remove')
            .setDescription('Remove a staff role mapping.')
            .addRoleOption((option) => option.setName('role').setDescription('Discord role to remove.').setRequired(true)))
            .addSubcommand((subcommand) => subcommand.setName('list').setDescription('List configured staff roles.')),
        requiredDiscordPermissions: [PermissionFlagsBits.ManageRoles],
        requiredRole: 'GLOBAL_ADMIN',
        async execute(interaction, context) {
            if (!interaction.inCachedGuild()) {
                await replyEphemeral(interaction, 'Staff roles can only be configured inside a server.');
                return;
            }
            const subcommand = interaction.options.getSubcommand();
            if (subcommand === 'set') {
                const role = interaction.options.getRole('role', true);
                const level = interaction.options.getString('level', true);
                await context.services.roleSync.setRoleMapping({
                    configuredByDiscordId: interaction.user.id,
                    guildId: interaction.guildId,
                    level,
                    roleId: role.id,
                });
                await context.services.logChannels.sendLog(interaction.guild, 'roles', {
                    color: 0x2f80ed,
                    description: `<@${interaction.user.id}> mapped <@&${role.id}> to ${level}.`,
                    title: 'Staff role mapped',
                });
                await replyPublic(interaction, `<@&${role.id}> is now mapped to ${level}.`);
                return;
            }
            if (subcommand === 'remove') {
                const role = interaction.options.getRole('role', true);
                const removed = await context.services.roleSync.removeRoleMapping({
                    configuredByDiscordId: interaction.user.id,
                    guildId: interaction.guildId,
                    roleId: role.id,
                });
                await context.services.logChannels.sendLog(interaction.guild, 'roles', {
                    color: removed ? 0xf2c94c : 0x828282,
                    description: removed
                        ? `<@${interaction.user.id}> removed staff mapping for <@&${role.id}>.`
                        : `<@${interaction.user.id}> tried to remove an unmapped staff role <@&${role.id}>.`,
                    title: removed ? 'Staff role unmapped' : 'Staff role mapping not found',
                });
                await replyPublic(interaction, removed ? `Removed mapping for <@&${role.id}>.` : 'That role was not mapped.');
                return;
            }
            const mappings = await context.services.roleSync.listRoleMappings(interaction.guildId);
            const embed = new EmbedBuilder()
                .setTitle('Staff role mappings')
                .setColor(mappings.length === 0 ? 0xf2c94c : 0x9b51e0)
                .setDescription(mappings.length === 0
                ? 'No staff roles are configured yet.'
                : mappings.map((mapping) => `**${mapping.level}**: <@&${mapping.roleId}>`).join('\n'))
                .setTimestamp();
            await replyPublic(interaction, { embeds: [embed] });
        },
    },
];
//# sourceMappingURL=staffRoleCommands.js.map