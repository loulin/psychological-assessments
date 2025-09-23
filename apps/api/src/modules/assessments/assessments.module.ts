import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { ParticipantsRepository } from '../participants/participants.repository';
import { SubmissionsRepository } from '../submissions/submissions.repository';
import { ScoresRepository } from '../scores/scores.repository';
import { ExportAuditRepository } from '../exports/export-audit.repository';
import { AssessmentsService } from './assessments.service';
import { AssessmentsController } from './assessments.controller';
import { SubmissionsController } from './submissions.controller';
import { EventsLogger } from '../../telemetry/events.logger';

@Module({
  imports: [DatabaseModule],
  controllers: [AssessmentsController, SubmissionsController],
  providers: [
    AssessmentsService,
    ParticipantsRepository,
    SubmissionsRepository,
    ScoresRepository,
    ExportAuditRepository,
    EventsLogger,
  ],
  exports: [AssessmentsService],
})
export class AssessmentsModule {}
