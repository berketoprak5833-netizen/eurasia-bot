import type { GuildMember } from 'discord.js';

export const roleWeights = {
  HELPER: 10,
  MODERATOR: 20,
  COUNTRY_ADMIN: 30,
  GLOBAL_ADMIN: 40,
  NETWORK_OWNER: 50,
} as const;

export type NetworkRole = keyof typeof roleWeights;

export function hasRequiredNetworkRole(
  actual: NetworkRole | undefined,
  required: NetworkRole,
): boolean {
  if (!actual) {
    return false;
  }

  return roleWeights[actual] >= roleWeights[required];
}

export function isConfiguredOwner(member: GuildMember, ownerIds: readonly string[]): boolean {
  return ownerIds.includes(member.id);
}
