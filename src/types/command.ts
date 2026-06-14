import type {
  ChatInputCommandInteraction,
  PermissionResolvable,
  SlashCommandBuilder,
  SlashCommandOptionsOnlyBuilder,
  SlashCommandSubcommandsOnlyBuilder,
} from 'discord.js';

import type { BotContext } from './context.js';
import type { NetworkRole } from '../security/permissions.js';

export type SlashCommandData =
  | SlashCommandBuilder
  | SlashCommandOptionsOnlyBuilder
  | SlashCommandSubcommandsOnlyBuilder;

export interface CommandDefinition {
  readonly category: string;
  readonly cooldownSeconds?: number;
  readonly data: SlashCommandData;
  readonly requiredDiscordPermissions?: readonly PermissionResolvable[];
  readonly requiredRole?: NetworkRole;
  execute(interaction: ChatInputCommandInteraction, context: BotContext): Promise<void>;
}
