import type { CommandDefinition } from '../types/command.js';
import type { EventDefinition } from '../types/event.js';

export interface PlatformModule {
  readonly name: string;
  readonly commands: readonly CommandDefinition[];
  readonly events: readonly EventDefinition[];
}

export const modules: readonly PlatformModule[] = [];
