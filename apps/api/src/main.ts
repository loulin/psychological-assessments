import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import bodyParser from 'body-parser';
import cookieParser from 'cookie-parser';
import type { IncomingMessage, ServerResponse } from 'node:http';
import pino from 'pino';
import pinoHttp from 'pino-http';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  const explicitOrigins = (process.env.CORS_ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  const derivedOrigins = [
    process.env.NEXT_PUBLIC_API_BASE_URL,
    process.env.NEXT_PUBLIC_API_BROWSER_BASE_URL,
    process.env.INTERNAL_API_BASE_URL,
    process.env.WECHAT_OAUTH_REDIRECT_URI,
    process.env.WECHAT_SESSION_REDIRECT_BASE,
  ]
    .map((candidate) => {
      if (!candidate) return null;
      try {
        return new URL(candidate).origin;
      } catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        Logger.warn(`无法从环境变量解析来源: ${candidate} (${detail})`, 'Bootstrap');
        return null;
      }
    })
    .filter((origin): origin is string => Boolean(origin));

  const allowedOrigins = new Set<string>([...explicitOrigins, ...derivedOrigins]);
  const allowAll = allowedOrigins.size === 0;

  if (allowAll) {
    Logger.warn('CORS 未配置显式来源，默认允许所有来源', 'Bootstrap');
  } else {
    Logger.log(`CORS 允许来源: ${Array.from(allowedOrigins).join(', ')}`, 'Bootstrap');
  }
  app.enableCors({
    origin: (origin, callback) => {
      if (!origin || allowAll || allowedOrigins.has(origin)) {
        callback(null, true);
        return;
      }
      Logger.warn(`拦截未授权的 CORS 来源: ${origin}`, 'Bootstrap');
      callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
  });
  const httpLogger = pinoHttp({
    logger: pino({ level: process.env.LOG_LEVEL ?? 'info' }),
    customLogLevel: (_req: IncomingMessage, res: ServerResponse, error?: Error) => {
      if (error || res.statusCode >= 500) return 'error';
      if (res.statusCode >= 400) return 'warn';
      return 'info';
    },
    customSuccessMessage: (req: IncomingMessage, res: ServerResponse) =>
      `${req.method ?? 'UNKNOWN'} ${req.url ?? ''} -> ${res.statusCode}`,
  });
  app.use(httpLogger);
  app.use(bodyParser.text({ type: ['application/xml', 'text/xml'] }));
  app.use(cookieParser());
  app.setGlobalPrefix('api/v1');
  const port = process.env.API_PORT ? Number(process.env.API_PORT) : 4000;
  await app.listen(port);
  Logger.log(`API 服务已启动，监听端口 ${port}`, 'Bootstrap');
}

bootstrap().catch((error) => {
  // eslint-disable-next-line no-console
  console.error('Nest 应用启动失败', error);
  process.exit(1);
});
