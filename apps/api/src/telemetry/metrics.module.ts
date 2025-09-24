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

const metricsProviders = [
  makeHistogramProvider({
    name: REQUEST_DURATION,
    help: 'API request duration in seconds',
    buckets: [0.05, 0.1, 0.2, 0.5, 1, 2],
    labelNames: ['method', 'path', 'status'],
  }),
  makeCounterProvider({
    name: REQUEST_TOTAL,
    help: 'Total number of API requests',
    labelNames: ['method', 'path'],
  }),
  makeCounterProvider({
    name: 'wechat_session_tokens_generated_total',
    help: 'Total number of WeChat session tokens generated',
    labelNames: ['channel'],
  }),
  makeCounterProvider({
    name: 'wechat_session_consume_outcome_total',
    help: 'WeChat session consume outcomes',
    labelNames: ['outcome'],
  }),
  makeCounterProvider({
    name: 'wechat_session_status_outcome_total',
    help: 'WeChat session status outcomes',
    labelNames: ['outcome'],
  }),
  makeCounterProvider({
    name: 'wechat_session_errors_total',
    help: 'WeChat session error events grouped by reason',
    labelNames: ['reason'],
  }),
];

@Module({
  imports: [ConfigModule, PrometheusModule.register()],
  controllers: [MetricsController],
  providers: metricsProviders,
  exports: [PrometheusModule, ...metricsProviders],
})
export class MetricsModule {}
