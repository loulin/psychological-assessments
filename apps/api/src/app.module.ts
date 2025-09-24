import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { DatabaseModule } from './database/database.module';
import { AssessmentsModule } from './modules/assessments/assessments.module';
import { WechatSessionModule } from './modules/wechat-session/wechat-session.module';
import { JobsModule } from './jobs/jobs.module';
import { MetricsModule } from './telemetry/metrics.module';
import { RequestMetricsInterceptor } from './telemetry/request-metrics.interceptor';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    DatabaseModule,
    AssessmentsModule,
    WechatSessionModule,
    JobsModule,
    MetricsModule,
  ],
  providers: [
    {
      provide: APP_INTERCEPTOR,
      useClass: RequestMetricsInterceptor,
    },
  ],
})
export class AppModule {}
