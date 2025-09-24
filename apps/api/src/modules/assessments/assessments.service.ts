import { ConflictException, Injectable, UnprocessableEntityException } from '@nestjs/common';
import {
  listInstrumentMetadata,
  scoreInstrument,
  type InstrumentCode,
} from '@psych-assessments/scoring';
import type { InstrumentMetadata } from '@psych-assessments/scoring';
import { ParticipantsRepository } from '../participants/participants.repository';
import { SubmissionsRepository } from '../submissions/submissions.repository';
import { ScoresRepository } from '../scores/scores.repository';
import { submitAssessmentSchema, type SubmitAssessmentDto } from './dto/submit-assessment.dto';
import { SubmissionResponseDto } from './dto/submit-assessment.dto';
import { EventsLogger } from '../../telemetry/events.logger';

interface AssessmentSummary {
  code: InstrumentCode;
  name: string;
  type: 'self_report';
  version: string;
  itemCount: number;
  estimatedMinutes: number;
  references: string[];
}

const ASSESSMENT_DETAILS: Record<
  InstrumentCode,
  { estimatedMinutes: number; references: string[] }
> = {
  MHC: {
    estimatedMinutes: 25,
    references: [
      'Zung WWK. A rating instrument for anxiety disorders. Psychosomatics. 1971;12(6):371-379.',
      'Zung WWK. A self-rating depression scale. Arch Gen Psychiatry. 1965;12:63-70.',
      'Derogatis LR. SCL-90-R: Administration, Scoring & Procedures Manual. NCS Pearson; 1994.',
    ],
  },
  SAS: {
    estimatedMinutes: 5,
    references: [
      'Zung WWK. A rating instrument for anxiety disorders. Psychosomatics. 1971;12(6):371-379.',
    ],
  },
  SDS: {
    estimatedMinutes: 5,
    references: ['Zung WWK. A self-rating depression scale. Arch Gen Psychiatry. 1965;12:63-70.'],
  },
  SCL90: {
    estimatedMinutes: 15,
    references: [
      'Derogatis LR. SCL-90-R: Administration, Scoring & Procedures Manual. NCS Pearson; 1994.',
    ],
  },
};

@Injectable()
export class AssessmentsService {
  constructor(
    private readonly participantsRepository: ParticipantsRepository,
    private readonly submissionsRepository: SubmissionsRepository,
    private readonly scoresRepository: ScoresRepository,
    private readonly eventsLogger: EventsLogger
  ) {}

  listAvailableInstruments(): AssessmentSummary[] {
    return listInstrumentMetadata().map((metadata) => this.mapMetadataToSummary(metadata));
  }

  async getSubmissionStatus(openid: string) {
    const openidHash = this.participantsRepository.generateOpenIdHash(openid);
    const participant = await this.participantsRepository.findByOpenIdHash(openidHash);

    if (!participant) {
      return {
        completed: false,
        instrumentCodes: [] as string[],
      };
    }

    const submission = await this.submissionsRepository.findByParticipantId(participant.id);
    if (!submission || submission.deletedAt) {
      return {
        completed: false,
        instrumentCodes: [] as string[],
      };
    }

    return {
      completed: true,
      completedAt: submission.submittedAt ?? submission.updatedAt ?? new Date(),
      instrumentCodes: [submission.instrumentCode],
    };
  }

  async submitAssessment(
    instrumentCode: InstrumentCode,
    openid: string,
    dto: SubmitAssessmentDto
  ): Promise<SubmissionResponseDto> {
    const payload = submitAssessmentSchema.parse(dto);
    const openidHash = this.participantsRepository.generateOpenIdHash(openid);

    const participant = await this.ensureParticipantRecord(openid, openidHash, payload);

    const existingSubmission = await this.submissionsRepository.findByParticipantId(participant.id);
    if (existingSubmission && !existingSubmission.deletedAt) {
      throw new ConflictException('您已提交过本次测评，请耐心等待结果');
    }

    let scoringResult;
    try {
      scoringResult = scoreInstrument(instrumentCode, {
        instrumentVersion: payload.instrumentVersion ?? participant.consentVersion,
        responses: payload.responses,
      });
    } catch (error) {
      throw new UnprocessableEntityException(`评分失败: ${(error as Error).message}`);
    }

    const submission = await this.submissionsRepository.createSubmission({
      participantId: participant.id,
      instrumentCode,
      instrumentVersion: scoringResult.instrumentVersion,
      responses: payload.responses,
      submittedAt: new Date(),
      deliveryChannel: 'wechat_h5',
      metadata: {
        profile: payload.profile,
      },
    });

    await this.scoresRepository.upsertScoreFromResult(submission.id, scoringResult);
    this.eventsLogger.logScore({
      submissionId: submission.id,
      instrumentCode: scoringResult.instrumentCode,
      severityLevel: scoringResult.severityLevel,
      rawScore: scoringResult.rawScore,
      standardScore: scoringResult.standardScore,
    });

    const response = new SubmissionResponseDto();
    response.submissionId = submission.id;
    response.submittedAt = submission.submittedAt ?? new Date();
    response.message = '已收到，正在后台评分';
    return response;
  }

  private async ensureParticipantRecord(
    openid: string,
    openidHash: string,
    payload: SubmitAssessmentDto
  ) {
    const existing = await this.participantsRepository.findByOpenIdHash(openidHash);
    if (existing) {
      return existing;
    }

    const participant = await this.participantsRepository.createParticipant({
      openid: Buffer.from(openid, 'utf8'),
      openidHash,
      anonymousCode: payload.profile.anonymousCode,
      gender: payload.profile.gender,
      age: payload.profile.age,
      educationLevel: payload.profile.educationLevel,
      maritalStatus: payload.profile.maritalStatus,
      consentVersion: 'v1.0',
      consentedAt: new Date(),
    });

    this.eventsLogger.logConsent({
      openidHash,
      consentVersion: participant.consentVersion,
    });

    return participant;
  }

  private mapMetadataToSummary(metadata: InstrumentMetadata): AssessmentSummary {
    const detail = ASSESSMENT_DETAILS[metadata.code];

    return {
      code: metadata.code,
      name: metadata.name,
      type: 'self_report',
      version: metadata.version,
      itemCount: metadata.itemCount,
      estimatedMinutes: detail?.estimatedMinutes ?? 10,
      references: detail?.references ?? [],
    };
  }
}
