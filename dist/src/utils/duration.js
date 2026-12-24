const durationPattern = /^(\d+)(s|m|h|d|w)$/i;
const multipliers = {
    s: 1_000,
    m: 60_000,
    h: 3_600_000,
    d: 86_400_000,
    w: 604_800_000,
};
export function parseDuration(input) {
    const match = durationPattern.exec(input.trim());
    if (!match) {
        throw new Error('Duration must use a format like 30m, 12h, 7d, or 2w.');
    }
    const [, rawAmount, rawUnit] = match;
    const amount = Number(rawAmount);
    if (!rawUnit) {
        throw new Error('Duration unit is required.');
    }
    const multiplier = multipliers[rawUnit.toLowerCase()];
    if (!Number.isSafeInteger(amount) || amount <= 0 || multiplier === undefined) {
        throw new Error('Duration must be a positive safe integer.');
    }
    return amount * multiplier;
}
export function addDurationToNow(durationMs) {
    return new Date(Date.now() + durationMs);
}
//# sourceMappingURL=duration.js.map