import { z } from 'zod';
export const discordSnowflakeSchema = z.string().regex(/^\d{17,20}$/);
export const safeReasonSchema = z.string().trim().min(3).max(1_000);
export const safeMessageSchema = z.string().trim().min(1).max(2_000);
export const countryCodeSchema = z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/);
export function parseDiscordSnowflake(value) {
    return discordSnowflakeSchema.parse(value);
}
//# sourceMappingURL=validation.js.map