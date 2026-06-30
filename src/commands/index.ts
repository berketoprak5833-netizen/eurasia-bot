import { aiCommands } from './aiCommands.js';
import { analyticsCommands } from './analyticsCommands.js';
import { applicationCommands } from './applicationCommands.js';
import { communityCommands } from './communityCommands.js';
import { globalModerationCommands } from './globalModerationCommands.js';
import { operationsCommands } from './operationsCommands.js';
import { robloxCommands } from './robloxCommands.js';
import { sayCommands } from './sayCommands.js';
import { staffRoleCommands } from './staffRoleCommands.js';
import { staffCommands } from './staffCommands.js';
import { welcomeCommands } from './welcomeCommands.js';

export const commands = [
  ...globalModerationCommands,
  ...sayCommands,
  ...analyticsCommands,
  ...communityCommands,
  ...staffCommands,
  ...staffRoleCommands,
  ...operationsCommands,
  ...applicationCommands,
  ...welcomeCommands,
  ...aiCommands,
  ...robloxCommands,
] as const;
