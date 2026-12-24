-- Extend existing enums.
ALTER TYPE "StaffActionType" ADD VALUE IF NOT EXISTS 'APPLICATION_REVIEW';
ALTER TYPE "StaffActionType" ADD VALUE IF NOT EXISTS 'QOTD_POST';
ALTER TYPE "StaffActionType" ADD VALUE IF NOT EXISTS 'ROBLOX_GROUP_ACTION';

ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'APPLICATION_PANEL_SENT';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'APPLICATION_SUBMITTED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'APPLICATION_REVIEWED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'QOTD_POSTED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'STAFF_ROLE_CONFIGURED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'AI_CHANNEL_CONFIGURED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'ROBLOX_ACCOUNT_LINKED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'ROBLOX_GROUP_BOUND';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'ROBLOX_GROUP_ACTION';

-- Create new enums.
CREATE TYPE "ApplicationSubmissionStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE TYPE "QotdStatus" AS ENUM ('OPEN', 'CLOSED');
CREATE TYPE "RobloxVerificationStatus" AS ENUM ('PENDING', 'VERIFIED', 'EXPIRED');
CREATE TYPE "RobloxActionType" AS ENUM ('KICK', 'DEMOTE');
CREATE TYPE "RobloxActionStatus" AS ENUM ('REQUESTED', 'COMPLETED', 'FAILED');

-- Create new feature tables.
CREATE TABLE "application_templates" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "questions" JSONB NOT NULL,
    "reviewChannelId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdByDiscordId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "application_templates_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "application_submissions" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "applicantDiscordId" TEXT NOT NULL,
    "answers" JSONB NOT NULL,
    "status" "ApplicationSubmissionStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedByDiscordId" TEXT,
    "reviewNote" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "application_submissions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "qotd_questions" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "messageId" TEXT,
    "question" TEXT NOT NULL,
    "status" "QotdStatus" NOT NULL DEFAULT 'OPEN',
    "createdByDiscordId" TEXT NOT NULL,
    "closedByDiscordId" TEXT,
    "closedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "qotd_questions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ai_channel_settings" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "persona" TEXT NOT NULL,
    "cooldownSeconds" INTEGER NOT NULL DEFAULT 60,
    "createdByDiscordId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_channel_settings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "roblox_account_links" (
    "id" TEXT NOT NULL,
    "discordId" TEXT NOT NULL,
    "robloxUserId" TEXT NOT NULL,
    "robloxUsername" TEXT NOT NULL,
    "verifiedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "roblox_account_links_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "roblox_verification_challenges" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "discordId" TEXT NOT NULL,
    "robloxUserId" TEXT NOT NULL,
    "robloxUsername" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "status" "RobloxVerificationStatus" NOT NULL DEFAULT 'PENDING',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "roblox_verification_challenges_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "roblox_group_bindings" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "groupName" TEXT,
    "minimumRole" "RoleLevel" NOT NULL DEFAULT 'GLOBAL_ADMIN',
    "createdByDiscordId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "roblox_group_bindings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "roblox_moderation_actions" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "actionType" "RobloxActionType" NOT NULL,
    "status" "RobloxActionStatus" NOT NULL DEFAULT 'REQUESTED',
    "moderatorDiscordId" TEXT NOT NULL,
    "targetDiscordId" TEXT,
    "robloxUserId" TEXT NOT NULL,
    "reason" TEXT,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "roblox_moderation_actions_pkey" PRIMARY KEY ("id")
);

-- Create indexes and unique constraints.
CREATE INDEX "application_templates_guildId_isActive_idx" ON "application_templates"("guildId", "isActive");
CREATE INDEX "application_submissions_guildId_status_idx" ON "application_submissions"("guildId", "status");
CREATE INDEX "application_submissions_applicantDiscordId_createdAt_idx" ON "application_submissions"("applicantDiscordId", "createdAt");
CREATE INDEX "qotd_questions_guildId_status_idx" ON "qotd_questions"("guildId", "status");
CREATE INDEX "qotd_questions_channelId_createdAt_idx" ON "qotd_questions"("channelId", "createdAt");
CREATE UNIQUE INDEX "ai_channel_settings_guildId_channelId_key" ON "ai_channel_settings"("guildId", "channelId");
CREATE INDEX "ai_channel_settings_guildId_enabled_idx" ON "ai_channel_settings"("guildId", "enabled");
CREATE UNIQUE INDEX "roblox_account_links_discordId_key" ON "roblox_account_links"("discordId");
CREATE UNIQUE INDEX "roblox_account_links_robloxUserId_key" ON "roblox_account_links"("robloxUserId");
CREATE INDEX "roblox_account_links_robloxUsername_idx" ON "roblox_account_links"("robloxUsername");
CREATE INDEX "roblox_verification_challenges_guildId_discordId_status_idx" ON "roblox_verification_challenges"("guildId", "discordId", "status");
CREATE INDEX "roblox_verification_challenges_robloxUserId_status_idx" ON "roblox_verification_challenges"("robloxUserId", "status");
CREATE UNIQUE INDEX "roblox_group_bindings_guildId_groupId_key" ON "roblox_group_bindings"("guildId", "groupId");
CREATE INDEX "roblox_group_bindings_guildId_idx" ON "roblox_group_bindings"("guildId");
CREATE INDEX "roblox_moderation_actions_guildId_createdAt_idx" ON "roblox_moderation_actions"("guildId", "createdAt");
CREATE INDEX "roblox_moderation_actions_robloxUserId_createdAt_idx" ON "roblox_moderation_actions"("robloxUserId", "createdAt");
