import { RateLimiter } from '../security/rateLimiter.js';
import { AnalyticsService } from './analyticsService.js';
import { AnnouncementService } from './announcementService.js';
import { AntiNukeService } from './antiNukeService.js';
import { AntiRaidService } from './antiRaidService.js';
import { AiService } from './aiService.js';
import { ApplicationService } from './applicationService.js';
import { AuditLogService } from './auditLogService.js';
import { AuthService } from './authService.js';
import { BackupService } from './backupService.js';
import { EconomyService } from './economyService.js';
import { GlobalModerationService } from './globalModerationService.js';
import { LogChannelService } from './logChannelService.js';
import { QotdService } from './qotdService.js';
import { RoleSyncService } from './roleSyncService.js';
import { RobloxService } from './robloxService.js';
import { SayService } from './sayService.js';
import { StaffService } from './staffService.js';
import { TicketService } from './ticketService.js';
import { VerificationService } from './verificationService.js';
import { WelcomeService } from './welcomeService.js';
export function createServices(input) {
    const auditLogs = new AuditLogService(input.prisma);
    const staff = new StaffService(input.prisma);
    const logChannels = new LogChannelService(input.prisma, auditLogs);
    return {
        analytics: new AnalyticsService(input.prisma),
        announcements: new AnnouncementService(input.prisma, auditLogs, staff),
        antiNuke: new AntiNukeService(input.redis, auditLogs, staff, logChannels),
        antiRaid: new AntiRaidService(input.redis, auditLogs, staff, logChannels),
        ai: new AiService(input.config.ai, input.prisma, input.redis, auditLogs, input.logger),
        applications: new ApplicationService(input.prisma, auditLogs, staff),
        auditLogs,
        auth: new AuthService(input.config, input.redis, auditLogs),
        backups: new BackupService(input.prisma, auditLogs),
        economy: new EconomyService(input.prisma, auditLogs, staff, input.logger),
        logChannels,
        moderation: new GlobalModerationService(input.prisma, auditLogs, staff),
        qotd: new QotdService(input.prisma, auditLogs, staff),
        rateLimiter: new RateLimiter(input.redis),
        roleSync: new RoleSyncService(input.prisma, auditLogs, input.config.discord.ownerIds),
        roblox: new RobloxService(input.config.roblox, input.prisma, auditLogs, staff),
        say: new SayService(),
        staff,
        tickets: new TicketService(input.prisma, auditLogs, staff),
        verification: new VerificationService(input.prisma, auditLogs),
        welcomes: new WelcomeService(input.prisma),
    };
}
//# sourceMappingURL=index.js.map