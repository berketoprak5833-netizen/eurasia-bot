import { calculateSourcePayout, economyIncomeSources, economyShopItems, getIncomeSourceDefinition, getShopItem, } from './economyCatalog.js';
const dayMs = 86_400_000;
const defaultPayoutIntervalDays = 4;
export class EconomyService {
    prisma;
    auditLogs;
    staff;
    logger;
    interval;
    constructor(prisma, auditLogs, staff, logger) {
        this.prisma = prisma;
        this.auditLogs = auditLogs;
        this.staff = staff;
        this.logger = logger;
    }
    startScheduler() {
        this.interval = setInterval(() => {
            void this.runDuePayouts().catch((error) => {
                this.logger.warn({ error }, 'Economy payout scheduler failed');
            });
        }, 60 * 60_000);
        this.interval.unref();
        void this.runDuePayouts().catch((error) => {
            this.logger.warn({ error }, 'Initial economy payout check failed');
        });
    }
    stopScheduler() {
        if (this.interval) {
            clearInterval(this.interval);
        }
    }
    listIncomeCatalog() {
        return economyIncomeSources;
    }
    listShopCatalog() {
        return economyShopItems;
    }
    async ensureAccount(guildId) {
        return this.prisma.economyAccount.upsert({
            create: {
                guildId,
                nextPayoutAt: new Date(Date.now() + defaultPayoutIntervalDays * dayMs),
                payoutIntervalDays: defaultPayoutIntervalDays,
            },
            update: {},
            where: { guildId },
        });
    }
    async setPayoutInterval(input) {
        const days = input.days === 3 ? 3 : 4;
        const nextPayoutAt = new Date(Date.now() + days * dayMs);
        const account = await this.prisma.economyAccount.upsert({
            create: {
                guildId: input.guildId,
                nextPayoutAt,
                payoutIntervalDays: days,
            },
            update: {
                nextPayoutAt,
                payoutIntervalDays: days,
            },
            where: { guildId: input.guildId },
        });
        await Promise.all([
            this.recordTransaction({
                actorDiscordId: input.actorDiscordId,
                amount: 0,
                balanceAfter: account.balance,
                guildId: input.guildId,
                reason: `Payout interval set to ${days} days.`,
                type: 'MANUAL_ADJUSTMENT',
            }),
            this.auditLogs.record({
                action: 'ECONOMY_UPDATED',
                actorDiscordId: input.actorDiscordId,
                guildId: input.guildId,
                metadata: { days, nextPayoutAt: nextPayoutAt.toISOString() },
            }),
        ]);
        return nextPayoutAt;
    }
    async setIncomeSource(input) {
        const definition = getIncomeSourceDefinition(input.sourceKey);
        if (!definition) {
            throw new Error('Unknown income source.');
        }
        const account = await this.ensureAccount(input.guildId);
        const level = Math.min(Math.max(input.level, 1), definition.maxLevel);
        const basePayout = Math.min(Math.max(input.basePayout ?? definition.basePayout, 1_000), 50_000);
        const multiplier = Math.min(Math.max(input.multiplier ?? 1, 0.25), 2);
        const source = await this.prisma.economyIncomeSource.upsert({
            create: {
                active: true,
                basePayout,
                createdByDiscordId: input.actorDiscordId,
                guildId: input.guildId,
                level,
                multiplier,
                name: definition.name,
                sourceKey: definition.key,
            },
            update: {
                active: true,
                basePayout,
                level,
                multiplier,
                name: definition.name,
            },
            where: {
                guildId_sourceKey: {
                    guildId: input.guildId,
                    sourceKey: definition.key,
                },
            },
        });
        const payout = calculateSourcePayout(source);
        await Promise.all([
            this.recordTransaction({
                actorDiscordId: input.actorDiscordId,
                amount: 0,
                balanceAfter: account.balance,
                guildId: input.guildId,
                metadata: {
                    basePayout,
                    level,
                    multiplier,
                    payout,
                    sourceKey: definition.key,
                },
                reason: `Configured ${definition.name} income.`,
                type: 'SOURCE_CONFIGURED',
            }),
            this.auditLogs.record({
                action: 'ECONOMY_UPDATED',
                actorDiscordId: input.actorDiscordId,
                guildId: input.guildId,
                metadata: {
                    basePayout,
                    level,
                    multiplier,
                    payout,
                    sourceKey: definition.key,
                },
            }),
        ]);
        return {
            basePayout: source.basePayout,
            level: source.level,
            name: source.name,
            payout,
            sourceKey: source.sourceKey,
        };
    }
    async removeIncomeSource(input) {
        const account = await this.ensureAccount(input.guildId);
        const result = await this.prisma.economyIncomeSource.updateMany({
            data: { active: false },
            where: {
                guildId: input.guildId,
                sourceKey: input.sourceKey,
            },
        });
        if (result.count > 0) {
            await this.recordTransaction({
                actorDiscordId: input.actorDiscordId,
                amount: 0,
                balanceAfter: account.balance,
                guildId: input.guildId,
                metadata: { sourceKey: input.sourceKey },
                reason: 'Income source disabled.',
                type: 'SOURCE_CONFIGURED',
            });
        }
        return result.count > 0;
    }
    async getOverview(guildId) {
        const account = await this.ensureAccount(guildId);
        const [sources, inventory] = await Promise.all([
            this.prisma.economyIncomeSource.findMany({
                orderBy: { sourceKey: 'asc' },
                where: { guildId },
            }),
            this.prisma.economyInventoryItem.findMany({
                orderBy: { itemName: 'asc' },
                select: {
                    itemKey: true,
                    itemName: true,
                    quantity: true,
                },
                where: { guildId },
            }),
        ]);
        const mappedSources = sources.map((source) => ({
            active: source.active,
            basePayout: source.basePayout,
            level: source.level,
            multiplier: source.multiplier,
            name: source.name,
            payout: source.active ? calculateSourcePayout(source) : 0,
            sourceKey: source.sourceKey,
        }));
        return {
            account,
            inventory,
            nextPayoutAmount: mappedSources.reduce((total, source) => total + source.payout, 0),
            sources: mappedSources,
        };
    }
    async runPayout(input) {
        const account = await this.ensureAccount(input.guildId);
        const now = new Date();
        if (!input.force && account.nextPayoutAt && account.nextPayoutAt.getTime() > now.getTime()) {
            return {
                amount: 0,
                balanceAfter: account.balance,
                nextPayoutAt: account.nextPayoutAt,
                paid: false,
                reason: 'Payout is not due yet.',
            };
        }
        const sources = await this.prisma.economyIncomeSource.findMany({
            where: {
                active: true,
                guildId: input.guildId,
            },
        });
        const amount = sources.reduce((total, source) => total + calculateSourcePayout(source), 0);
        if (amount <= 0) {
            return {
                amount: 0,
                balanceAfter: account.balance,
                nextPayoutAt: account.nextPayoutAt,
                paid: false,
                reason: 'No active income sources.',
            };
        }
        const nextPayoutAt = new Date(now.getTime() + account.payoutIntervalDays * dayMs);
        const balanceAfter = account.balance + amount;
        await this.prisma.economyAccount.update({
            data: {
                balance: { increment: amount },
                lastPayoutAt: now,
                lifetimeEarned: { increment: amount },
                nextPayoutAt,
            },
            where: { guildId: input.guildId },
        });
        await Promise.all([
            this.recordTransaction({
                amount,
                balanceAfter,
                guildId: input.guildId,
                metadata: {
                    sourceCount: sources.length,
                    sources: sources.map((source) => ({
                        key: source.sourceKey,
                        level: source.level,
                        payout: calculateSourcePayout(source),
                    })),
                },
                reason: 'Country economy payout.',
                type: 'PAYOUT',
                ...(input.actorDiscordId ? { actorDiscordId: input.actorDiscordId } : {}),
            }),
            this.auditLogs.record({
                action: 'ECONOMY_PAYOUT',
                guildId: input.guildId,
                metadata: {
                    amount,
                    nextPayoutAt: nextPayoutAt.toISOString(),
                    sourceCount: sources.length,
                },
                ...(input.actorDiscordId ? { actorDiscordId: input.actorDiscordId } : {}),
            }),
        ]);
        return {
            amount,
            balanceAfter,
            nextPayoutAt,
            paid: true,
        };
    }
    async runDuePayouts() {
        const dueAccounts = await this.prisma.economyAccount.findMany({
            take: 25,
            where: {
                nextPayoutAt: {
                    lte: new Date(),
                },
            },
        });
        let paid = 0;
        for (const account of dueAccounts) {
            const result = await this.runPayout({ guildId: account.guildId });
            if (result.paid) {
                paid += 1;
            }
        }
        return paid;
    }
    async purchase(input) {
        const item = getShopItem(input.itemKey);
        if (!item) {
            throw new Error('Unknown shop item.');
        }
        const quantity = Math.min(Math.max(input.quantity, 1), item.maxQuantity);
        const totalCost = item.price * quantity;
        const result = await this.prisma.$transaction(async (tx) => {
            const account = await tx.economyAccount.upsert({
                create: {
                    guildId: input.guildId,
                    nextPayoutAt: new Date(Date.now() + defaultPayoutIntervalDays * dayMs),
                    payoutIntervalDays: defaultPayoutIntervalDays,
                },
                update: {},
                where: { guildId: input.guildId },
            });
            const inventory = await tx.economyInventoryItem.findUnique({
                where: {
                    guildId_itemKey: {
                        guildId: input.guildId,
                        itemKey: item.key,
                    },
                },
            });
            const currentQuantity = inventory?.quantity ?? 0;
            if (currentQuantity + quantity > item.maxQuantity) {
                throw new Error(`This country can only own ${item.maxQuantity} ${item.name}.`);
            }
            if (account.balance < totalCost) {
                throw new Error(`Not enough country money. Needed ${totalCost}, but balance is ${account.balance}.`);
            }
            const balanceAfter = account.balance - totalCost;
            await tx.economyAccount.update({
                data: {
                    balance: { decrement: totalCost },
                    lifetimeSpent: { increment: totalCost },
                },
                where: { guildId: input.guildId },
            });
            await tx.economyInventoryItem.upsert({
                create: {
                    guildId: input.guildId,
                    itemKey: item.key,
                    itemName: item.name,
                    quantity,
                },
                update: {
                    itemName: item.name,
                    quantity: { increment: quantity },
                },
                where: {
                    guildId_itemKey: {
                        guildId: input.guildId,
                        itemKey: item.key,
                    },
                },
            });
            await tx.economyPurchase.create({
                data: {
                    guildId: input.guildId,
                    itemKey: item.key,
                    itemName: item.name,
                    purchasedByDiscordId: input.actorDiscordId,
                    quantity,
                    totalCost,
                    unitCost: item.price,
                },
            });
            await tx.economyTransaction.create({
                data: {
                    actorDiscordId: input.actorDiscordId,
                    amount: -totalCost,
                    balanceAfter,
                    guildId: input.guildId,
                    metadata: {
                        itemKey: item.key,
                        quantity,
                        unitCost: item.price,
                    },
                    reason: `Purchased ${quantity}x ${item.name}.`,
                    type: 'PURCHASE',
                },
            });
            return { balanceAfter };
        });
        await Promise.all([
            this.auditLogs.record({
                action: 'ECONOMY_PURCHASE',
                actorDiscordId: input.actorDiscordId,
                guildId: input.guildId,
                metadata: {
                    itemKey: item.key,
                    quantity,
                    totalCost,
                },
            }),
            this.staff.record({
                actionType: 'ECONOMY_MANAGEMENT',
                guildId: input.guildId,
                staffDiscordId: input.actorDiscordId,
                targetId: item.key,
            }),
        ]);
        return {
            balanceAfter: result.balanceAfter,
            itemName: item.name,
            quantity,
            totalCost,
        };
    }
    async adjustBalance(input) {
        const account = await this.ensureAccount(input.guildId);
        const balanceAfter = account.balance + input.amount;
        if (balanceAfter < 0) {
            throw new Error('This adjustment would make the country balance negative.');
        }
        await this.prisma.economyAccount.update({
            data: {
                balance: { increment: input.amount },
                ...(input.amount > 0 ? { lifetimeEarned: { increment: input.amount } } : {}),
                ...(input.amount < 0 ? { lifetimeSpent: { increment: Math.abs(input.amount) } } : {}),
            },
            where: { guildId: input.guildId },
        });
        await Promise.all([
            this.recordTransaction({
                actorDiscordId: input.actorDiscordId,
                amount: input.amount,
                balanceAfter,
                guildId: input.guildId,
                reason: input.reason,
                type: 'MANUAL_ADJUSTMENT',
            }),
            this.auditLogs.record({
                action: 'ECONOMY_UPDATED',
                actorDiscordId: input.actorDiscordId,
                guildId: input.guildId,
                metadata: {
                    amount: input.amount,
                    reason: input.reason,
                },
            }),
        ]);
        return balanceAfter;
    }
    async listTransactions(guildId) {
        return this.prisma.economyTransaction.findMany({
            orderBy: { createdAt: 'desc' },
            select: {
                amount: true,
                balanceAfter: true,
                createdAt: true,
                reason: true,
                type: true,
            },
            take: 10,
            where: { guildId },
        });
    }
    async getLeaderboard(sortBy = 'balance', limit = 10) {
        const orderBy = sortBy === 'earned'
            ? { lifetimeEarned: 'desc' }
            : sortBy === 'spent'
                ? { lifetimeSpent: 'desc' }
                : { balance: 'desc' };
        return this.prisma.economyAccount.findMany({
            orderBy,
            select: {
                balance: true,
                guildId: true,
                lifetimeEarned: true,
                lifetimeSpent: true,
                nextPayoutAt: true,
            },
            take: limit,
        });
    }
    async recordTransaction(input) {
        await this.prisma.economyTransaction.create({
            data: {
                amount: input.amount,
                balanceAfter: input.balanceAfter,
                guildId: input.guildId,
                reason: input.reason,
                type: input.type,
                ...(input.actorDiscordId ? { actorDiscordId: input.actorDiscordId } : {}),
                ...(input.metadata === undefined ? {} : { metadata: input.metadata }),
            },
        });
    }
}
//# sourceMappingURL=economyService.js.map