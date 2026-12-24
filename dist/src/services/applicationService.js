export class ApplicationService {
    prisma;
    auditLogs;
    staff;
    constructor(prisma, auditLogs, staff) {
        this.prisma = prisma;
        this.auditLogs = auditLogs;
        this.staff = staff;
    }
    async createTemplate(input) {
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
    async getTemplate(templateId) {
        const template = await this.prisma.applicationTemplate.findFirst({
            where: {
                id: templateId,
                isActive: true,
            },
        });
        return template ? mapTemplate(template) : null;
    }
    async listTemplates(guildId) {
        const templates = await this.prisma.applicationTemplate.findMany({
            orderBy: { createdAt: 'desc' },
            take: 20,
            where: { guildId, isActive: true },
        });
        return templates.map(mapTemplate);
    }
    async submit(input) {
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
    async review(input) {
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
    async listPending(guildId) {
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
function mapTemplate(template) {
    return {
        description: template.description,
        id: template.id,
        name: template.name,
        questions: Array.isArray(template.questions)
            ? template.questions.filter((question) => typeof question === 'string')
            : [],
        reviewChannelId: template.reviewChannelId,
    };
}
//# sourceMappingURL=applicationService.js.map