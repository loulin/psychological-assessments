import { Injectable, UnprocessableEntityException } from '@nestjs/common';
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

interface SubmissionStatusResult {
  completed: boolean;
  completedAt?: Date;
  instrumentCodes: string[];
  result?: SubmissionResponseDto['result'];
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

  async getSubmissionStatus(openid: string): Promise<SubmissionStatusResult> {
    const openidHash = this.participantsRepository.generateOpenIdHash(openid);
    const participant = await this.participantsRepository.findByOpenIdHash(openidHash);

    if (!participant) {
      return {
        completed: false,
        instrumentCodes: [] as string[],
      };
    }

    const submissions = await this.submissionsRepository.findActiveByParticipant(participant.id);

    if (submissions.length === 0) {
      return {
        completed: false,
        instrumentCodes: [] as string[],
      };
    }

    const submission = submissions.reduce((latest, current) => {
      if (!latest) return current;
      const latestTime = latest.submittedAt ?? latest.updatedAt ?? new Date(0);
      const currentTime = current.submittedAt ?? current.updatedAt ?? new Date(0);
      return currentTime > latestTime ? current : latest;
    });

    const scoreReport = await this.scoresRepository.findBySubmissionId(submission.id);
    let resultSummary: SubmissionResponseDto['result'] | undefined;

    if (scoreReport) {
      resultSummary = {
        instrumentCode: submission.instrumentCode,
        instrumentVersion: submission.instrumentVersion,
        rawScore: scoreReport.rawScore,
        standardScore: scoreReport.standardScore ?? undefined,
        severityLevel: scoreReport.severityLevel ?? undefined,
        dimensionScores: scoreReport.dimensionScores as Record<string, number>,
        dimensionInterpretations:
          (scoreReport.interpretations as Record<string, string> | undefined) ?? {},
        algorithmVersion: scoreReport.algorithmVersion,
      };
    } else {
      try {
        const computed = scoreInstrument(submission.instrumentCode as InstrumentCode, {
          instrumentVersion: submission.instrumentVersion,
          responses: submission.responses as Record<string, number>,
        });

        resultSummary = {
          instrumentCode: computed.instrumentCode,
          instrumentVersion: computed.instrumentVersion,
          rawScore: computed.rawScore,
          standardScore: computed.standardScore,
          severityLevel: computed.severityLevel,
          dimensionScores: computed.dimensionScores,
          dimensionInterpretations: computed.dimensionInterpretations,
          algorithmVersion: computed.algorithmVersion,
        };
      } catch {
        // 如果重新评分失败，则保持已完成状态但不返回即时结果
        resultSummary = undefined;
      }
    }

    return {
      completed: true,
      completedAt: submission.submittedAt ?? submission.updatedAt ?? new Date(),
      instrumentCodes: submissions.map((item) => item.instrumentCode),
      result: resultSummary,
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

    const existingSubmission = await this.submissionsRepository.findByParticipantAndInstrument(
      participant.id,
      instrumentCode
    );

    let scoringResult;
    try {
      scoringResult = scoreInstrument(instrumentCode, {
        instrumentVersion: payload.instrumentVersion ?? participant.consentVersion,
        responses: payload.responses,
      });
    } catch (error) {
      throw new UnprocessableEntityException(`评分失败: ${(error as Error).message}`);
    }

    const metadata = {
      profile: payload.profile,
    };

    let submission;

    if (existingSubmission && !existingSubmission.deletedAt) {
      submission = await this.submissionsRepository.updateSubmission(existingSubmission.id, {
        instrumentVersion: scoringResult.instrumentVersion,
        responses: payload.responses,
        metadata,
      });
    } else if (existingSubmission && existingSubmission.deletedAt) {
      submission = await this.submissionsRepository.updateSubmission(existingSubmission.id, {
        instrumentVersion: scoringResult.instrumentVersion,
        responses: payload.responses,
        metadata,
      });
    } else {
      submission = await this.submissionsRepository.createSubmission({
        participantId: participant.id,
        instrumentCode,
        instrumentVersion: scoringResult.instrumentVersion,
        responses: payload.responses,
        submittedAt: new Date(),
        deliveryChannel: 'wechat_h5',
        metadata,
      });
    }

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
    response.message = '评分已完成，以下为各维度的即时解读';
    response.result = {
      instrumentCode: scoringResult.instrumentCode,
      instrumentVersion: scoringResult.instrumentVersion,
      rawScore: scoringResult.rawScore,
      standardScore: scoringResult.standardScore,
      severityLevel: scoringResult.severityLevel,
      dimensionScores: scoringResult.dimensionScores,
      dimensionInterpretations: scoringResult.dimensionInterpretations,
      algorithmVersion: scoringResult.algorithmVersion,
    };
    return response;
  }

  private async ensureParticipantRecord(
    openid: string,
    openidHash: string,
    payload: SubmitAssessmentDto
  ) {
    const existing = await this.participantsRepository.findByOpenIdHash(openidHash);
    if (existing) {
      const updated = await this.participantsRepository.updateParticipant(existing.id, {
        anonymousCode: payload.profile.anonymousCode,
        gender: payload.profile.gender,
        age: payload.profile.age,
        educationLevel: payload.profile.educationLevel,
        maritalStatus: payload.profile.maritalStatus,
        contactInfo: payload.profile.contactInfo,
      });

      return updated;
    }

    const participant = await this.participantsRepository.createParticipant({
      openid: Buffer.from(openid, 'utf8'),
      openidHash,
      anonymousCode: payload.profile.anonymousCode,
      gender: payload.profile.gender,
      age: payload.profile.age,
      educationLevel: payload.profile.educationLevel,
      maritalStatus: payload.profile.maritalStatus,
      contactInfo: payload.profile.contactInfo,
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

  async resetSubmission(instrumentCode: InstrumentCode, openid: string): Promise<void> {
    const openidHash = this.participantsRepository.generateOpenIdHash(openid);
    const participant = await this.participantsRepository.findByOpenIdHash(openidHash);

    if (!participant) {
      return;
    }

    const existingSubmission = await this.submissionsRepository.findByParticipantAndInstrument(
      participant.id,
      instrumentCode
    );
    if (!existingSubmission || existingSubmission.deletedAt) {
      return;
    }

    await this.submissionsRepository.markDeleted(existingSubmission.id);
  }
}
