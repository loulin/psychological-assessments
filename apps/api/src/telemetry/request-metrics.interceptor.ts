import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { InjectMetric } from '@willsoto/nestjs-prometheus';
import type { Counter, Histogram } from 'prom-client';
import { Observable, tap } from 'rxjs';

@Injectable()
export class RequestMetricsInterceptor implements NestInterceptor {
  constructor(
    @InjectMetric('api_request_duration_seconds')
    private readonly requestHistogram: Histogram,
    @InjectMetric('api_request_total')
    private readonly requestCounter: Counter
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const request = http.getRequest<Request & { route?: { path: string } }>();
    const response = http.getResponse<{ statusCode: number }>();
    const method = request?.method ?? 'UNKNOWN';
    const path = request?.route?.path ?? request?.url ?? 'unknown';

    const endTimer = this.requestHistogram.startTimer({ method, path });
    this.requestCounter.inc({ method, path });

    return next.handle().pipe(
      tap({
        next: () => endTimer({ status: response?.statusCode ?? 200 }),
        error: () => endTimer({ status: 500 }),
      })
    );
  }
}
