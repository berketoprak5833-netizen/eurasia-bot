import { PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';

import type { RoleLevel } from '../generated/prisma/enums.js';
import type { CommandDefinition } from '../types/command.js';
import { replyEphemeral, replyPublic } from '../utils/responses.js';

export const staffRoleCommands: readonly CommandDefinition[] = [
  {
    category: 'roles',
    cooldownSeconds: 10,
    data: new SlashCommandBuilder()
      .setName('staffroles')
      .setDescription('Choose which Discord roles count as network staff roles.')
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
      .addSubcommand((subcommand) =>
        subcommand
          .setName('set')
          .setDescription('Map a Discord role to a staff level.')
          .addRoleOption((option) =>
            option.setName('role').setDescription('Discord role to map.').setRequired(true),
          )
          .addStringOption((option) =>
            option
              .setName('level')
              .setDescription('Network staff level.')
              .setRequired(true)
              .addChoices(
                { name: 'Network Owner', value: 'NETWORK_OWNER' },
                { name: 'Global Admin', value: 'GLOBAL_ADMIN' },
                { name: 'Country Admin', value: 'COUNTRY_ADMIN' },
                { name: 'Moderator', value: 'MODERATOR' },
                { name: 'Helper', value: 'HELPER' },
              ),
          ),
      )
      .addSubcommand((subcommand) =>
        subcommand
          .setName('remove')
          .setDescription('Remove a staff role mapping.')
          .addRoleOption((option) =>
            option.setName('role').setDescription('Discord role to remove.').setRequired(true),
          ),
      )
      .addSubcommand((subcommand) =>
        subcommand.setName('list').setDescription('List configured staff roles.'),
      ),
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
        const level = interaction.options.getString('level', true) as RoleLevel;

        await context.services.roleSync.setRoleMapping({
          configuredByDiscordId: interaction.user.id,
          guildId: interaction.guildId,
          level,
          roleId: role.id,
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

        await replyPublic(
          interaction,
          removed ? `Removed mapping for <@&${role.id}>.` : 'That role was not mapped.',
        );
        return;
      }

      const mappings = await context.services.roleSync.listRoleMappings(interaction.guildId);
      await replyPublic(
        interaction,
        mappings.length === 0
          ? 'No staff roles are configured yet.'
          : mappings.map((mapping) => `${mapping.level}: <@&${mapping.roleId}>`).join('\n'),
      );
    },
  },
];
