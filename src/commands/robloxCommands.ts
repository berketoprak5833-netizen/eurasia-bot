import { SlashCommandBuilder } from 'discord.js';

import type { RobloxActionType } from '../generated/prisma/enums.js';
import type { CommandDefinition } from '../types/command.js';
import { replyEphemeral, replyPublic } from '../utils/responses.js';

export const robloxCommands: readonly CommandDefinition[] = [
  {
    category: 'roblox',
    cooldownSeconds: 10,
    data: new SlashCommandBuilder()
      .setName('roblox')
      .setDescription('Roblox verification and group management.')
      .addSubcommandGroup((group) =>
        group
          .setName('verify')
          .setDescription('Link your Roblox account.')
          .addSubcommand((subcommand) =>
            subcommand
              .setName('start')
              .setDescription('Start Roblox verification.')
              .addStringOption((option) =>
                option
                  .setName('username')
                  .setDescription('Roblox username.')
                  .setMaxLength(20)
                  .setRequired(true),
              ),
          )
          .addSubcommand((subcommand) =>
            subcommand
              .setName('confirm')
              .setDescription('Confirm Roblox verification after adding the code to your profile.'),
          ),
      )
      .addSubcommand((subcommand) =>
        subcommand
          .setName('whois')
          .setDescription('Show a member Roblox link.')
          .addUserOption((option) =>
            option.setName('user').setDescription('Discord user.').setRequired(true),
          ),
      )
      .addSubcommandGroup((group) =>
        group
          .setName('group')
          .setDescription('Manage linked Roblox groups.')
          .addSubcommand((subcommand) =>
            subcommand
              .setName('bind')
              .setDescription('Bind a Roblox group to this Discord server.')
              .addStringOption((option) =>
                option.setName('group_id').setDescription('Roblox group ID.').setRequired(true),
              ),
          )
          .addSubcommand((subcommand) =>
            subcommand
              .setName('kick')
              .setDescription('Kick a verified Discord member from a Roblox group.')
              .addUserOption((option) =>
                option.setName('user').setDescription('Verified Discord user.').setRequired(true),
              )
              .addStringOption((option) =>
                option.setName('group_id').setDescription('Roblox group ID.').setRequired(true),
              )
              .addStringOption((option) =>
                option
                  .setName('reason')
                  .setDescription('Reason.')
                  .setMaxLength(300)
                  .setRequired(false),
              ),
          )
          .addSubcommand((subcommand) =>
            subcommand
              .setName('demote')
              .setDescription('Move a verified member to a lower Roblox group role.')
              .addUserOption((option) =>
                option.setName('user').setDescription('Verified Discord user.').setRequired(true),
              )
              .addStringOption((option) =>
                option.setName('group_id').setDescription('Roblox group ID.').setRequired(true),
              )
              .addStringOption((option) =>
                option
                  .setName('role_id')
                  .setDescription('Target lower Roblox role ID.')
                  .setRequired(true),
              )
              .addStringOption((option) =>
                option
                  .setName('reason')
                  .setDescription('Reason.')
                  .setMaxLength(300)
                  .setRequired(false),
              ),
          ),
      ),
    async execute(interaction, context) {
      if (!interaction.inCachedGuild()) {
        await replyEphemeral(interaction, 'Roblox commands can only be used inside a server.');
        return;
      }

      const group = interaction.options.getSubcommandGroup(false);
      const subcommand = interaction.options.getSubcommand();

      if (group === 'verify' && subcommand === 'start') {
        const challenge = await context.services.roblox.createVerificationChallenge({
          discordId: interaction.user.id,
          guildId: interaction.guildId,
          username: interaction.options.getString('username', true),
        });

        await replyEphemeral(
          interaction,
          [
            `Roblox account found: **${challenge.robloxUsername}** (${challenge.robloxUserId})`,
            'Put this code in your Roblox profile description:',
            `\`${challenge.code}\``,
            'Then run `/roblox verify confirm`.',
          ].join('\n'),
        );
        return;
      }

      if (group === 'verify' && subcommand === 'confirm') {
        const result = await context.services.roblox.confirmVerification({
          discordId: interaction.user.id,
          guildId: interaction.guildId,
        });

        await replyEphemeral(
          interaction,
          result
            ? `Roblox verified: **${result.robloxUsername}**.`
            : 'No valid verification was found. Make sure the code is in your Roblox profile description.',
        );
        return;
      }

      if (subcommand === 'whois') {
        const user = interaction.options.getUser('user', true);
        const link = await context.services.roblox.getLinkedAccount(user.id);

        await replyPublic(
          interaction,
          link
            ? `<@${user.id}> is linked to **${link.robloxUsername}** (${link.robloxUserId}).`
            : `<@${user.id}> has not verified Roblox yet.`,
        );
        return;
      }

      const allowed = await context.services.roleSync.assertMemberRole(
        interaction.member,
        'GLOBAL_ADMIN',
      );

      if (!allowed) {
        await replyEphemeral(
          interaction,
          'You need the global admin network role for Roblox group actions.',
        );
        return;
      }

      if (group === 'group' && subcommand === 'bind') {
        const groupId = interaction.options.getString('group_id', true);
        const result = await context.services.roblox.bindGroup({
          createdByDiscordId: interaction.user.id,
          groupId,
          guildId: interaction.guildId,
        });

        await replyPublic(
          interaction,
          `Roblox group bound: ${result.groupName ? `**${result.groupName}**` : groupId}.`,
        );
        return;
      }

      const target = interaction.options.getUser('user', true);
      const linked = await context.services.roblox.getLinkedAccount(target.id);

      if (!linked) {
        await replyEphemeral(interaction, 'That Discord user has not verified Roblox yet.');
        return;
      }

      const actionType: RobloxActionType = subcommand === 'kick' ? 'KICK' : 'DEMOTE';
      const reason = interaction.options.getString('reason');
      const roleId = interaction.options.getString('role_id');
      const result = await context.services.roblox.performGroupAction({
        actionType,
        groupId: interaction.options.getString('group_id', true),
        guildId: interaction.guildId,
        moderatorDiscordId: interaction.user.id,
        robloxUserId: linked.robloxUserId,
        targetDiscordId: target.id,
        ...(reason ? { reason } : {}),
        ...(roleId ? { roleId } : {}),
      });

      await replyPublic(interaction, result.message);
    },
  },
];
