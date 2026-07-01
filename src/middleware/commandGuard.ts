import type { ChatInputCommandInteraction } from 'discord.js';

import type { CooldownManager } from '../security/cooldowns.js';
import type { CommandDefinition } from '../types/command.js';
import type { BotContext } from '../types/context.js';

export async function validateCommandAccess(input: {
  readonly command: CommandDefinition;
  readonly context: BotContext;
  readonly cooldowns: CooldownManager;
  readonly interaction: ChatInputCommandInteraction;
}): Promise<string | undefined> {
  const { command, context, cooldowns, interaction } = input;
  const cooldownSeconds = command.cooldownSeconds ?? 3;
  const cooldownKey = `command:${interaction.commandName}:${interaction.user.id}`;
  const retryAfter = cooldowns.consume(cooldownKey, cooldownSeconds);

  if (retryAfter > 0) {
    return `Slow down. Try again in ${retryAfter}s.`;
  }

  if (!interaction.guild || !interaction.inCachedGuild()) {
    return 'This command can only be used inside a Discord server.';
  }

  const member = interaction.member;

  if (command.requiredDiscordPermissions?.length) {
    const missing = command.requiredDiscordPermissions.filter(
      (permission) => !member.permissions.has(permission),
    );

    if (missing.length > 0) {
      return 'You do not have the Discord permissions required for this command. Check your Discord role permissions and run `/platform setupcheck`.';
    }
  }

  if (command.requiredRole) {
    const allowed = await context.services.roleSync.assertMemberRole(member, command.requiredRole);

    if (!allowed) {
      return `You need the ${command.requiredRole
        .replaceAll('_', ' ')
        .toLowerCase()} network role for this command. A global admin can fix this with \`/staffroles set\`.`;
    }
  }

  return undefined;
}
