import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { CleanupExpiredDataJob } from './cleanup-expired-data.job';
import { EventsLogger } from '../telemetry/events.logger';

@Module({
  imports: [DatabaseModule],
  providers: [CleanupExpiredDataJob, EventsLogger],
})
export class JobsModule {}
