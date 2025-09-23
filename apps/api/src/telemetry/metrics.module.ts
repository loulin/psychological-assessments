import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import {
  PrometheusModule,
  makeCounterProvider,
  makeHistogramProvider,
} from '@willsoto/nestjs-prometheus';
import { MetricsController } from './metrics.controller';

const REQUEST_DURATION = 'api_request_duration_seconds';
const REQUEST_TOTAL = 'api_request_total';

@Module({
  imports: [ConfigModule, PrometheusModule.register()],
  controllers: [MetricsController],
  providers: [
    makeHistogramProvider({
      name: REQUEST_DURATION,
      help: 'API request duration in seconds',
      buckets: [0.05, 0.1, 0.2, 0.5, 1, 2],
    }),
    makeCounterProvider({
      name: REQUEST_TOTAL,
      help: 'Total number of API requests',
    }),
  ],
  exports: [PrometheusModule],
})
export class MetricsModule {}
