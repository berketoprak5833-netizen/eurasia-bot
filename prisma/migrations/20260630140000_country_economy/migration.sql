ALTER TYPE "StaffActionType" ADD VALUE IF NOT EXISTS 'ECONOMY_MANAGEMENT';

ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'ECONOMY_PAYOUT';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'ECONOMY_PURCHASE';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'ECONOMY_UPDATED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'MANAGEMENT_SERVER_CONFIGURED';

CREATE TYPE "EconomyTransactionType" AS ENUM (
  'PAYOUT',
  'PURCHASE',
  'MANUAL_ADJUSTMENT',
  'SOURCE_CONFIGURED',
  'REFUND'
);

ALTER TABLE "servers" ADD COLUMN "isManagement" BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX "servers_isManagement_idx" ON "servers"("isManagement");

CREATE TABLE "economy_accounts" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "balance" INTEGER NOT NULL DEFAULT 0,
    "lifetimeEarned" INTEGER NOT NULL DEFAULT 0,
    "lifetimeSpent" INTEGER NOT NULL DEFAULT 0,
    "payoutIntervalDays" INTEGER NOT NULL DEFAULT 4,
    "lastPayoutAt" TIMESTAMP(3),
    "nextPayoutAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "economy_accounts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "economy_income_sources" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "sourceKey" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "level" INTEGER NOT NULL DEFAULT 1,
    "basePayout" INTEGER NOT NULL,
    "multiplier" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdByDiscordId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "economy_income_sources_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "economy_transactions" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "type" "EconomyTransactionType" NOT NULL,
    "amount" INTEGER NOT NULL,
    "balanceAfter" INTEGER NOT NULL,
    "actorDiscordId" TEXT,
    "reason" TEXT NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "economy_transactions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "economy_inventory_items" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "itemKey" TEXT NOT NULL,
    "itemName" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "economy_inventory_items_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "economy_purchases" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "itemKey" TEXT NOT NULL,
    "itemName" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitCost" INTEGER NOT NULL,
    "totalCost" INTEGER NOT NULL,
    "purchasedByDiscordId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "economy_purchases_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "economy_accounts_guildId_key" ON "economy_accounts"("guildId");
CREATE INDEX "economy_accounts_nextPayoutAt_idx" ON "economy_accounts"("nextPayoutAt");
CREATE UNIQUE INDEX "economy_income_sources_guildId_sourceKey_key" ON "economy_income_sources"("guildId", "sourceKey");
CREATE INDEX "economy_income_sources_guildId_active_idx" ON "economy_income_sources"("guildId", "active");
CREATE INDEX "economy_transactions_guildId_createdAt_idx" ON "economy_transactions"("guildId", "createdAt");
CREATE INDEX "economy_transactions_type_createdAt_idx" ON "economy_transactions"("type", "createdAt");
CREATE UNIQUE INDEX "economy_inventory_items_guildId_itemKey_key" ON "economy_inventory_items"("guildId", "itemKey");
CREATE INDEX "economy_inventory_items_guildId_idx" ON "economy_inventory_items"("guildId");
CREATE INDEX "economy_purchases_guildId_createdAt_idx" ON "economy_purchases"("guildId", "createdAt");
CREATE INDEX "economy_purchases_itemKey_idx" ON "economy_purchases"("itemKey");
