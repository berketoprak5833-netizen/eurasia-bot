export class CommandRegistry {
    commands = new Map();
    all() {
        return [...this.commands.values()];
    }
    get(name) {
        return this.commands.get(name);
    }
    register(command) {
        if (this.commands.has(command.data.name)) {
            throw new Error(`Command already registered: ${command.data.name}`);
        }
        this.commands.set(command.data.name, command);
    }
    registerAll(commands) {
        for (const command of commands) {
            this.register(command);
        }
    }
}
//# sourceMappingURL=commandRegistry.js.map