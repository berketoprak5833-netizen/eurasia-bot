import { analyticsCommands } from './analyticsCommands.js';
import { globalModerationCommands } from './globalModerationCommands.js';
import { operationsCommands } from './operationsCommands.js';
import { sayCommands } from './sayCommands.js';
import { staffCommands } from './staffCommands.js';

export const commands = [
  ...globalModerationCommands,
  ...sayCommands,
  ...analyticsCommands,
  ...staffCommands,
  ...operationsCommands,
] as const;
