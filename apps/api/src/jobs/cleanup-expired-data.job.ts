import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../database/prisma.service';
import { calculateDeletionWindow, getRetentionCutoff } from '@psych-assessments/config';
import { EventsLogger } from '../telemetry/events.logger';

@Injectable()
export class CleanupExpiredDataJob {
  private readonly logger = new Logger(CleanupExpiredDataJob.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly eventsLogger: EventsLogger
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_1AM)
  async handleCleanup(): Promise<void> {
    const cutoff = getRetentionCutoff();
    this.logger.log(`开始执行过期数据清理，截止时间 ${cutoff.toISOString()}`);

    const staleSubmissions = await this.prisma.assessmentSubmission.findMany({
      where: {
        deletedAt: null,
        submittedAt: {
          lt: cutoff,
        },
      },
      select: {
        id: true,
        participantId: true,
      },
    });

    if (staleSubmissions.length === 0) {
      this.logger.log('没有需要清理的提交记录');
      return;
    }

    const submissionIds = staleSubmissions.map((submission) => submission.id);
    const participantIds = staleSubmissions.map((submission) => submission.participantId);

    const scoreDeletion = await this.prisma.scoreReport.deleteMany({
      where: {
        submissionId: {
          in: submissionIds,
        },
      },
    });

    await this.prisma.assessmentSubmission.updateMany({
      where: {
        id: {
          in: submissionIds,
        },
      },
      data: {
        deletedAt: new Date(),
      },
    });

    this.logger.log(
      `已标记 ${submissionIds.length} 条提交为 deleted_at，并删除 ${scoreDeletion.count} 条评分记录。`
    );
    this.eventsLogger.logRetention({
      deletedSubmissions: submissionIds.length,
      deletedScores: scoreDeletion.count,
      cutoff: cutoff.toISOString(),
    });

    await this.cleanupParticipants(participantIds);
    await this.recordAudit(submissionIds.length, scoreDeletion.count);
    await this.cleanupWechatSessions();
  }

  private async cleanupParticipants(participantIds: string[]): Promise<void> {
    if (participantIds.length === 0) return;

    const participants = await this.prisma.participantProfile.findMany({
      where: {
        id: {
          in: participantIds,
        },
      },
      include: {
        submissions: {
          where: {
            deletedAt: null,
          },
          select: {
            id: true,
          },
        },
      },
    });

    const removable = participants
      .filter((participant) => participant.submissions.length === 0)
      .map((participant) => participant.id);

    if (removable.length === 0) return;

    await this.prisma.participantProfile.deleteMany({
      where: {
        id: {
          in: removable,
        },
      },
    });

    this.logger.log(`已删除 ${removable.length} 个无引用的参与者档案`);
  }

  private async recordAudit(submissionCount: number, scoreCount: number): Promise<void> {
    const window = calculateDeletionWindow();

    await this.prisma.exportAuditLog.create({
      data: {
        executedAt: new Date(),
        executedBy: process.env.EXPORT_OPERATOR ?? 'retention-job',
        rangeStart: window.rangeStart,
        rangeEnd: window.rangeEnd,
        recordCount: submissionCount,
        outputPaths: ['retention://cleanup'],
        checksum: `scores:${scoreCount}`,
        notes: 'RETENTION_PURGE',
      },
    });
  }

  private async cleanupWechatSessions(): Promise<void> {
    const now = new Date();

    const expiredTokens = await this.prisma.verificationToken.deleteMany({
      where: {
        expiresAt: {
          lt: now,
        },
      },
    });

    const expiredCaches = await this.prisma.identityCache.deleteMany({
      where: {
        expiresAt: {
          lt: now,
        },
      },
    });

    if (expiredTokens.count > 0) {
      this.logger.log(`已清理 ${expiredTokens.count} 条过期验证令牌`);
      this.eventsLogger.logWeChatSession({
        eventType: 'token.expired',
        severity: 'info',
        metadata: {
          reason: 'ttl_cleanup',
          count: expiredTokens.count,
        },
      });
    }

    if (expiredCaches.count > 0) {
      this.logger.log(`已删除 ${expiredCaches.count} 条过期身份缓存`);
      this.eventsLogger.logWeChatSession({
        eventType: 'cache.miss',
        severity: 'info',
        metadata: {
          reason: 'ttl_cleanup',
          count: expiredCaches.count,
        },
      });
    }
  }
}
