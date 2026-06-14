import type { GuildMember } from 'discord.js';

import type { DatabaseClient } from '../database/prisma.js';
import type { AuditLogService } from './auditLogService.js';

export class VerificationService {
  public constructor(
    private readonly prisma: DatabaseClient,
    private readonly auditLogs: AuditLogService,
  ) {}

  public async createChallenge(input: {
    readonly countryCode?: string | undefined;
    readonly discordId: string;
    readonly guildId: string;
  }): Promise<{ readonly challenge: string; readonly id: string }> {
    const first = 10 + Math.floor(Math.random() * 40);
    const second = 10 + Math.floor(Math.random() * 40);
    const expiresAt = new Date(Date.now() + 10 * 60_000);

    const attempt = await this.prisma.verificationAttempt.create({
      data: {
        challenge: `What is ${first} + ${second}?`,
        countryCode: input.countryCode ?? null,
        discordId: input.discordId,
        expectedAnswer: String(first + second),
        expiresAt,
        guildId: input.guildId,
      },
    });

    await this.auditLogs.record({
      action: 'VERIFICATION_ATTEMPT',
      guildId: input.guildId,
      metadata: { attemptId: attempt.id, status: 'PENDING' },
      targetDiscordId: input.discordId,
    });

    return { challenge: attempt.challenge, id: attempt.id };
  }

  public async verifyAnswer(input: {
    readonly answer: string;
    readonly attemptId: string;
    readonly member: GuildMember;
  }): Promise<boolean> {
    const attempt = await this.prisma.verificationAttempt.findUnique({
      where: { id: input.attemptId },
    });

    if (!attempt || attempt.status !== 'PENDING' || attempt.expiresAt <= new Date()) {
      return false;
    }

    const passed = attempt.expectedAnswer === input.answer.trim();

    await this.prisma.verificationAttempt.update({
      data: {
        completedAt: new Date(),
        status: passed ? 'PASSED' : 'FAILED',
      },
      where: { id: attempt.id },
    });

    await this.auditLogs.record({
      action: 'VERIFICATION_ATTEMPT',
      guildId: input.member.guild.id,
      metadata: { attemptId: attempt.id, status: passed ? 'PASSED' : 'FAILED' },
      targetDiscordId: input.member.id,
    });

    return passed;
  }

  public calculateAltRisk(member: GuildMember): number {
    const accountAgeDays = (Date.now() - member.user.createdTimestamp) / 86_400_000;

    if (accountAgeDays < 1) {
      return 90;
    }

    if (accountAgeDays < 7) {
      return 65;
    }

    if (accountAgeDays < 30) {
      return 30;
    }

    return 0;
  }
}
