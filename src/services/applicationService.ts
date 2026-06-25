import type { ApplicationSubmissionStatus } from '../generated/prisma/enums.js';
import type { DatabaseClient } from '../database/prisma.js';
import type { AuditLogService } from './auditLogService.js';
import type { StaffService } from './staffService.js';

export interface ApplicationTemplateSummary {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly questions: readonly string[];
  readonly reviewChannelId: string | null;
}

export class ApplicationService {
  public constructor(
    private readonly prisma: DatabaseClient,
    private readonly auditLogs: AuditLogService,
    private readonly staff: StaffService,
  ) {}

  public async createTemplate(input: {
    readonly createdByDiscordId: string;
    readonly description: string;
    readonly guildId: string;
    readonly name: string;
    readonly questions: readonly string[];
    readonly reviewChannelId?: string;
  }): Promise<ApplicationTemplateSummary> {
    const template = await this.prisma.applicationTemplate.create({
      data: {
        createdByDiscordId: input.createdByDiscordId,
        description: input.description,
        guildId: input.guildId,
        name: input.name,
        questions: [...input.questions],
        reviewChannelId: input.reviewChannelId ?? null,
      },
    });

    return mapTemplate(template);
  }

  public async getTemplate(templateId: string): Promise<ApplicationTemplateSummary | null> {
    const template = await this.prisma.applicationTemplate.findFirst({
      where: {
        id: templateId,
        isActive: true,
      },
    });

    return template ? mapTemplate(template) : null;
  }

  public async listTemplates(guildId: string): Promise<readonly ApplicationTemplateSummary[]> {
    const templates = await this.prisma.applicationTemplate.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
      where: { guildId, isActive: true },
    });

    return templates.map(mapTemplate);
  }

  public async submit(input: {
    readonly answers: readonly { readonly question: string; readonly answer: string }[];
    readonly applicantDiscordId: string;
    readonly guildId: string;
    readonly templateId: string;
  }): Promise<{
    readonly id: string;
    readonly reviewChannelId: string | null;
    readonly templateName: string;
  }> {
    const template = await this.prisma.applicationTemplate.findFirstOrThrow({
      where: {
        guildId: input.guildId,
        id: input.templateId,
        isActive: true,
      },
    });

    const submission = await this.prisma.applicationSubmission.create({
      data: {
        answers: [...input.answers],
        applicantDiscordId: input.applicantDiscordId,
        guildId: input.guildId,
        templateId: input.templateId,
      },
    });

    await this.auditLogs.record({
      action: 'APPLICATION_SUBMITTED',
      actorDiscordId: input.applicantDiscordId,
      guildId: input.guildId,
      metadata: {
        submissionId: submission.id,
        templateId: input.templateId,
      },
      targetDiscordId: input.applicantDiscordId,
    });

    return {
      id: submission.id,
      reviewChannelId: template.reviewChannelId,
      templateName: template.name,
    };
  }

  public async review(input: {
    readonly guildId: string;
    readonly note?: string;
    readonly reviewerDiscordId: string;
    readonly status: Extract<ApplicationSubmissionStatus, 'APPROVED' | 'REJECTED'>;
    readonly submissionId: string;
  }): Promise<void> {
    const submission = await this.prisma.applicationSubmission.update({
      data: {
        reviewedAt: new Date(),
        reviewedByDiscordId: input.reviewerDiscordId,
        reviewNote: input.note ?? null,
        status: input.status,
      },
      where: { id: input.submissionId },
    });

    await Promise.all([
      this.auditLogs.record({
        action: 'APPLICATION_REVIEWED',
        actorDiscordId: input.reviewerDiscordId,
        guildId: input.guildId,
        metadata: {
          note: input.note,
          status: input.status,
          submissionId: input.submissionId,
        },
        targetDiscordId: submission.applicantDiscordId,
      }),
      this.staff.record({
        actionType: 'APPLICATION_REVIEW',
        guildId: input.guildId,
        staffDiscordId: input.reviewerDiscordId,
        targetId: input.submissionId,
      }),
    ]);
  }

  public async listPending(guildId: string): Promise<
    readonly {
      readonly applicantDiscordId: string;
      readonly createdAt: Date;
      readonly id: string;
      readonly templateId: string;
    }[]
  > {
    return this.prisma.applicationSubmission.findMany({
      orderBy: { createdAt: 'asc' },
      select: {
        applicantDiscordId: true,
        createdAt: true,
        id: true,
        templateId: true,
      },
      take: 20,
      where: {
        guildId,
        status: 'PENDING',
      },
    });
  }
}

function mapTemplate(template: {
  readonly description: string;
  readonly id: string;
  readonly name: string;
  readonly questions: unknown;
  readonly reviewChannelId: string | null;
}): ApplicationTemplateSummary {
  return {
    description: template.description,
    id: template.id,
    name: template.name,
    questions: Array.isArray(template.questions)
      ? template.questions.filter((question): question is string => typeof question === 'string')
      : [],
    reviewChannelId: template.reviewChannelId,
  };
}
