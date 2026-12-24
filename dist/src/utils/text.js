export function truncate(value, maxLength) {
    if (value.length <= maxLength) {
        return value;
    }
    return `${value.slice(0, Math.max(0, maxLength - 1))}...`;
}
export function normalizeCountryCode(value) {
    if (!value) {
        return undefined;
    }
    const normalized = value.trim().toUpperCase();
    return /^[A-Z]{2}$/.test(normalized) ? normalized : undefined;
}
//# sourceMappingURL=text.js.map