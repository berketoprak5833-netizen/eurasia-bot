-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "ModerationStatus" AS ENUM ('ACTIVE', 'LIFTED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "AppealStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "TicketStatus" AS ENUM ('OPEN', 'CLAIMED', 'CLOSED');

-- CreateEnum
CREATE TYPE "AnnouncementStatus" AS ENUM ('DRAFT', 'SCHEDULED', 'SENT', 'CANCELLED', 'FAILED');

-- CreateEnum
CREATE TYPE "AnnouncementScope" AS ENUM ('GLOBAL', 'COUNTRY', 'SERVER');

-- CreateEnum
CREATE TYPE "StaffActionType" AS ENUM ('GLOBAL_BAN', 'GLOBAL_UNBAN', 'GLOBAL_MUTE', 'WARNING', 'TICKET_CLAIM', 'TICKET_CLOSE', 'ANNOUNCEMENT', 'VERIFICATION_REVIEW', 'ANTI_RAID_RESPONSE', 'ANTI_NUKE_RESPONSE');

-- CreateEnum
CREATE TYPE "AuditAction" AS ENUM ('COMMAND_EXECUTED', 'GLOBAL_BAN_CREATED', 'GLOBAL_BAN_LIFTED', 'GLOBAL_MUTE_CREATED', 'WARNING_CREATED', 'BLACKLIST_CREATED', 'APPEAL_UPDATED', 'TICKET_CREATED', 'TICKET_CLAIMED', 'TICKET_CLOSED', 'ANNOUNCEMENT_SENT', 'VERIFICATION_ATTEMPT', 'ROLE_SYNCED', 'SERVER_BACKUP_CREATED', 'ANTI_RAID_TRIGGERED', 'ANTI_NUKE_TRIGGERED', 'DASHBOARD_LOGIN', 'CONFIG_UPDATED');

-- CreateEnum
CREATE TYPE "BackupStatus" AS ENUM ('CREATED', 'RESTORE_STARTED', 'RESTORED', 'FAILED');

-- CreateEnum
CREATE TYPE "VerificationStatus" AS ENUM ('PENDING', 'PASSED', 'FAILED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "RoleLevel" AS ENUM ('NETWORK_OWNER', 'GLOBAL_ADMIN', 'COUNTRY_ADMIN', 'MODERATOR', 'HELPER');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "discordId" TEXT NOT NULL,
    "username" TEXT,
    "displayName" TEXT,
    "countryCode" TEXT,
    "avatarUrl" TEXT,
    "riskScore" INTEGER NOT NULL DEFAULT 0,
    "isBlacklisted" BOOLEAN NOT NULL DEFAULT false,
    "lastSeenAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "servers" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "countryCode" TEXT,
    "isMain" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "ownerId" TEXT,
    "joinedAt" TIMESTAMP(3),
    "leftAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "servers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "global_bans" (
    "id" TEXT NOT NULL,
    "targetDiscordId" TEXT NOT NULL,
    "moderatorDiscordId" TEXT NOT NULL,
    "sourceGuildId" TEXT,
    "reason" TEXT NOT NULL,
    "evidenceUrl" TEXT,
    "status" "ModerationStatus" NOT NULL DEFAULT 'ACTIVE',
    "expiresAt" TIMESTAMP(3),
    "liftedAt" TIMESTAMP(3),
    "liftedByDiscordId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "global_bans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "global_mutes" (
    "id" TEXT NOT NULL,
    "targetDiscordId" TEXT NOT NULL,
    "moderatorDiscordId" TEXT NOT NULL,
    "sourceGuildId" TEXT,
    "reason" TEXT NOT NULL,
    "status" "ModerationStatus" NOT NULL DEFAULT 'ACTIVE',
    "expiresAt" TIMESTAMP(3),
    "liftedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "global_mutes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "warnings" (
    "id" TEXT NOT NULL,
    "targetDiscordId" TEXT NOT NULL,
    "moderatorDiscordId" TEXT NOT NULL,
    "guildId" TEXT,
    "reason" TEXT NOT NULL,
    "weight" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "warnings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "global_blacklists" (
    "id" TEXT NOT NULL,
    "targetDiscordId" TEXT NOT NULL,
    "moderatorDiscordId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "global_blacklists_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "appeals" (
    "id" TEXT NOT NULL,
    "targetDiscordId" TEXT NOT NULL,
    "moderationId" TEXT,
    "moderationType" TEXT NOT NULL,
    "status" "AppealStatus" NOT NULL DEFAULT 'PENDING',
    "message" TEXT NOT NULL,
    "response" TEXT,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "appeals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "moderator_notes" (
    "id" TEXT NOT NULL,
    "targetDiscordId" TEXT NOT NULL,
    "authorDiscordId" TEXT NOT NULL,
    "guildId" TEXT,
    "note" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "moderator_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ticket_categories" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "channelId" TEXT,
    "autoCloseHours" INTEGER NOT NULL DEFAULT 72,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ticket_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tickets" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "channelId" TEXT,
    "categoryId" TEXT,
    "creatorDiscordId" TEXT NOT NULL,
    "claimedByDiscordId" TEXT,
    "status" "TicketStatus" NOT NULL DEFAULT 'OPEN',
    "subject" TEXT NOT NULL,
    "transcriptUrl" TEXT,
    "closedReason" TEXT,
    "closedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tickets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_activity" (
    "id" TEXT NOT NULL,
    "staffDiscordId" TEXT NOT NULL,
    "guildId" TEXT,
    "actionType" "StaffActionType" NOT NULL,
    "targetId" TEXT,
    "points" INTEGER NOT NULL DEFAULT 1,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_activity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "analytics_events" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "discordId" TEXT,
    "countryCode" TEXT,
    "eventType" TEXT NOT NULL,
    "metadata" JSONB,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "analytics_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "analytics_snapshots" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "countryCode" TEXT,
    "memberCount" INTEGER NOT NULL,
    "missingMembers" INTEGER NOT NULL DEFAULT 0,
    "growthRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "capturedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "analytics_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "action" "AuditAction" NOT NULL,
    "actorDiscordId" TEXT,
    "targetDiscordId" TEXT,
    "guildId" TEXT,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "announcements" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "embed" JSONB,
    "poll" JSONB,
    "scope" "AnnouncementScope" NOT NULL DEFAULT 'GLOBAL',
    "countryCode" TEXT,
    "guildId" TEXT,
    "status" "AnnouncementStatus" NOT NULL DEFAULT 'DRAFT',
    "scheduledFor" TIMESTAMP(3),
    "sentAt" TIMESTAMP(3),
    "createdByDiscordId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "announcements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "configurations" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "configurations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "backups" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "createdByDiscordId" TEXT NOT NULL,
    "status" "BackupStatus" NOT NULL DEFAULT 'CREATED',
    "channels" JSONB NOT NULL,
    "roles" JSONB NOT NULL,
    "permissions" JSONB NOT NULL,
    "emojis" JSONB NOT NULL,
    "settings" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "restoredAt" TIMESTAMP(3),

    CONSTRAINT "backups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_sync_mappings" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "level" "RoleLevel" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "role_sync_mappings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification_attempts" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "discordId" TEXT NOT NULL,
    "countryCode" TEXT,
    "challenge" TEXT NOT NULL,
    "expectedAnswer" TEXT NOT NULL,
    "status" "VerificationStatus" NOT NULL DEFAULT 'PENDING',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "verification_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_discordId_key" ON "users"("discordId");

-- CreateIndex
CREATE INDEX "users_countryCode_idx" ON "users"("countryCode");

-- CreateIndex
CREATE INDEX "users_riskScore_idx" ON "users"("riskScore");

-- CreateIndex
CREATE UNIQUE INDEX "servers_guildId_key" ON "servers"("guildId");

-- CreateIndex
CREATE INDEX "servers_countryCode_idx" ON "servers"("countryCode");

-- CreateIndex
CREATE INDEX "servers_isMain_idx" ON "servers"("isMain");

-- CreateIndex
CREATE INDEX "global_bans_targetDiscordId_status_idx" ON "global_bans"("targetDiscordId", "status");

-- CreateIndex
CREATE INDEX "global_bans_moderatorDiscordId_idx" ON "global_bans"("moderatorDiscordId");

-- CreateIndex
CREATE INDEX "global_bans_sourceGuildId_idx" ON "global_bans"("sourceGuildId");

-- CreateIndex
CREATE INDEX "global_mutes_targetDiscordId_status_idx" ON "global_mutes"("targetDiscordId", "status");

-- CreateIndex
CREATE INDEX "global_mutes_sourceGuildId_idx" ON "global_mutes"("sourceGuildId");

-- CreateIndex
CREATE INDEX "warnings_targetDiscordId_idx" ON "warnings"("targetDiscordId");

-- CreateIndex
CREATE INDEX "warnings_moderatorDiscordId_idx" ON "warnings"("moderatorDiscordId");

-- CreateIndex
CREATE INDEX "warnings_guildId_idx" ON "warnings"("guildId");

-- CreateIndex
CREATE INDEX "global_blacklists_targetDiscordId_active_idx" ON "global_blacklists"("targetDiscordId", "active");

-- CreateIndex
CREATE INDEX "appeals_targetDiscordId_status_idx" ON "appeals"("targetDiscordId", "status");

-- CreateIndex
CREATE INDEX "moderator_notes_targetDiscordId_idx" ON "moderator_notes"("targetDiscordId");

-- CreateIndex
CREATE UNIQUE INDEX "ticket_categories_guildId_name_key" ON "ticket_categories"("guildId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "tickets_channelId_key" ON "tickets"("channelId");

-- CreateIndex
CREATE INDEX "tickets_guildId_status_idx" ON "tickets"("guildId", "status");

-- CreateIndex
CREATE INDEX "tickets_creatorDiscordId_idx" ON "tickets"("creatorDiscordId");

-- CreateIndex
CREATE INDEX "staff_activity_staffDiscordId_createdAt_idx" ON "staff_activity"("staffDiscordId", "createdAt");

-- CreateIndex
CREATE INDEX "staff_activity_guildId_idx" ON "staff_activity"("guildId");

-- CreateIndex
CREATE INDEX "analytics_events_guildId_eventType_occurredAt_idx" ON "analytics_events"("guildId", "eventType", "occurredAt");

-- CreateIndex
CREATE INDEX "analytics_events_countryCode_occurredAt_idx" ON "analytics_events"("countryCode", "occurredAt");

-- CreateIndex
CREATE INDEX "analytics_snapshots_guildId_capturedAt_idx" ON "analytics_snapshots"("guildId", "capturedAt");

-- CreateIndex
CREATE INDEX "analytics_snapshots_countryCode_capturedAt_idx" ON "analytics_snapshots"("countryCode", "capturedAt");

-- CreateIndex
CREATE INDEX "audit_logs_action_createdAt_idx" ON "audit_logs"("action", "createdAt");

-- CreateIndex
CREATE INDEX "audit_logs_guildId_createdAt_idx" ON "audit_logs"("guildId", "createdAt");

-- CreateIndex
CREATE INDEX "audit_logs_actorDiscordId_createdAt_idx" ON "audit_logs"("actorDiscordId", "createdAt");

-- CreateIndex
CREATE INDEX "announcements_status_scheduledFor_idx" ON "announcements"("status", "scheduledFor");

-- CreateIndex
CREATE INDEX "announcements_scope_countryCode_idx" ON "announcements"("scope", "countryCode");

-- CreateIndex
CREATE UNIQUE INDEX "configurations_guildId_key_key" ON "configurations"("guildId", "key");

-- CreateIndex
CREATE INDEX "backups_guildId_createdAt_idx" ON "backups"("guildId", "createdAt");

-- CreateIndex
CREATE INDEX "role_sync_mappings_level_idx" ON "role_sync_mappings"("level");

-- CreateIndex
CREATE UNIQUE INDEX "role_sync_mappings_guildId_roleId_key" ON "role_sync_mappings"("guildId", "roleId");

-- CreateIndex
CREATE INDEX "verification_attempts_guildId_discordId_status_idx" ON "verification_attempts"("guildId", "discordId", "status");
