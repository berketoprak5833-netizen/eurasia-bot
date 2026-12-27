import { treasuryCommand, weatherCommand } from '../eab.js';
import { aiCommands } from './aiCommands.js';
import { analyticsCommands } from './analyticsCommands.js';
import { applicationCommands } from './applicationCommands.js';
import { auditCommands } from './auditCommands.js';
import { communityCommands } from './communityCommands.js';
import { economyCommands } from './economyCommands.js';
import { globalModerationCommands } from './globalModerationCommands.js';
import { helpCommands } from './helpCommands.js';
import { managementCommands } from './managementCommands.js';
import { operationsCommands } from './operationsCommands.js';
import { platformCommands } from './platformCommands.js';
import { robloxCommands } from './robloxCommands.js';
import { sayCommands } from './sayCommands.js';
import { settingsCommands } from './settingsCommands.js';
import { staffRoleCommands } from './staffRoleCommands.js';
import { staffCommands } from './staffCommands.js';
import { welcomeCommands } from './welcomeCommands.js';
export const commands = [
    ...helpCommands,
    ...globalModerationCommands,
    ...sayCommands,
    ...analyticsCommands,
    ...communityCommands,
    ...economyCommands,
    ...staffCommands,
    ...staffRoleCommands,
    ...managementCommands,
    ...settingsCommands,
    ...operationsCommands,
    ...platformCommands,
    ...auditCommands,
    ...applicationCommands,
    ...welcomeCommands,
    ...aiCommands,
    ...robloxCommands,
    treasuryCommand,
    weatherCommand,
];
