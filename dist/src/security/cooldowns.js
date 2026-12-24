export class CooldownManager {
    entries = new Map();
    consume(key, cooldownSeconds) {
        const now = Date.now();
        const availableAt = this.entries.get(key) ?? 0;
        if (availableAt > now) {
            return Math.ceil((availableAt - now) / 1_000);
        }
        this.entries.set(key, now + cooldownSeconds * 1_000);
        return 0;
    }
    clearExpired() {
        const now = Date.now();
        for (const [key, availableAt] of this.entries.entries()) {
            if (availableAt <= now) {
                this.entries.delete(key);
            }
        }
    }
}
//# sourceMappingURL=cooldowns.js.map