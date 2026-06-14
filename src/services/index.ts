import type { AppConfig } from '../config/index.js';
import type { DatabaseClient } from '../database/prisma.js';
import type { RedisClient } from '../database/redis.js';
import { RateLimiter } from '../security/rateLimiter.js';
import type { Logger } from '../utils/logger.js';
import { AnalyticsService } from './analyticsService.js';
import { AnnouncementService } from './announcementService.js';
import { AntiNukeService } from './antiNukeService.js';
import { AntiRaidService } from './antiRaidService.js';
import { AuditLogService } from './auditLogService.js';
import { AuthService } from './authService.js';
import { BackupService } from './backupService.js';
import { GlobalModerationService } from './globalModerationService.js';
import { RoleSyncService } from './roleSyncService.js';
import { SayService } from './sayService.js';
import { StaffService } from './staffService.js';
import { TicketService } from './ticketService.js';
import { VerificationService } from './verificationService.js';
import { WelcomeService } from './welcomeService.js';

export interface ServiceContainer {
  readonly analytics: AnalyticsService;
  readonly announcements: AnnouncementService;
  readonly antiNuke: AntiNukeService;
  readonly antiRaid: AntiRaidService;
  readonly auditLogs: AuditLogService;
  readonly auth: AuthService;
  readonly backups: BackupService;
  readonly moderation: GlobalModerationService;
  readonly rateLimiter: RateLimiter;
  readonly roleSync: RoleSyncService;
  readonly say: SayService;
  readonly staff: StaffService;
  readonly tickets: TicketService;
  readonly verification: VerificationService;
  readonly welcomes: WelcomeService;
}

export function createServices(input: {
  readonly config: AppConfig;
  readonly logger: Logger;
  readonly prisma: DatabaseClient;
  readonly redis: RedisClient;
}): ServiceContainer {
  const auditLogs = new AuditLogService(input.prisma);
  const staff = new StaffService(input.prisma);

  return {
    analytics: new AnalyticsService(input.prisma),
    announcements: new AnnouncementService(input.prisma, auditLogs, staff),
    antiNuke: new AntiNukeService(input.redis, auditLogs, staff),
    antiRaid: new AntiRaidService(input.redis, auditLogs, staff),
    auditLogs,
    auth: new AuthService(input.config, input.redis, auditLogs),
    backups: new BackupService(input.prisma, auditLogs),
    moderation: new GlobalModerationService(input.prisma, auditLogs, staff),
    rateLimiter: new RateLimiter(input.redis),
    roleSync: new RoleSyncService(input.prisma, auditLogs, input.config.discord.ownerIds),
    say: new SayService(),
    staff,
    tickets: new TicketService(input.prisma, auditLogs, staff),
    verification: new VerificationService(input.prisma, auditLogs),
    welcomes: new WelcomeService(input.prisma),
  };
}
