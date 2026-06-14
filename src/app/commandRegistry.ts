import type { CommandDefinition } from '../types/command.js';

export class CommandRegistry {
  private readonly commands = new Map<string, CommandDefinition>();

  public all(): readonly CommandDefinition[] {
    return [...this.commands.values()];
  }

  public get(name: string): CommandDefinition | undefined {
    return this.commands.get(name);
  }

  public register(command: CommandDefinition): void {
    if (this.commands.has(command.data.name)) {
      throw new Error(`Command already registered: ${command.data.name}`);
    }

    this.commands.set(command.data.name, command);
  }

  public registerAll(commands: readonly CommandDefinition[]): void {
    for (const command of commands) {
      this.register(command);
    }
  }
}
