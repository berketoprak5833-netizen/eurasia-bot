export class CooldownManager {
  private readonly entries = new Map<string, number>();

  public consume(key: string, cooldownSeconds: number): number {
    const now = Date.now();
    const availableAt = this.entries.get(key) ?? 0;

    if (availableAt > now) {
      return Math.ceil((availableAt - now) / 1_000);
    }

    this.entries.set(key, now + cooldownSeconds * 1_000);
    return 0;
  }

  public clearExpired(): void {
    const now = Date.now();

    for (const [key, availableAt] of this.entries.entries()) {
      if (availableAt <= now) {
        this.entries.delete(key);
      }
    }
  }
}
