import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { ValidationPipe, Logger } from '@nestjs/common';
import { Transport } from '@nestjs/microservices';
import { trustedProxySetting } from '@fas/shared';
import { existsSync } from 'fs';
import { join, dirname } from 'path';
import { WebsocketModule } from './websocket.module';

function resolveProtoPath(): string {
  let dir = __dirname;
  for (let i = 0; i < 10; i++) {
    const candidate = join(dir, 'proto', 'ingestion.proto');
    if (existsSync(candidate)) return candidate;
    dir = dirname(dir);
  }
  throw new Error('apps/proto/ingestion.proto not found');
}

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  const host = process.env.SOCKET_HOST || '0.0.0.0';
  const port = Number(process.env.SOCKET_PORT || 3006);
  const grpcPort = process.env.GRPC_PORT || '50051';
  const isProduction = process.env.NODE_ENV === 'production';

  const adapter = new FastifyAdapter({
    trustProxy: trustedProxySetting(),
    bodyLimit: 10 * 1024 * 1024,
  });

  const allowedOrigins = isProduction
    ? (process.env.ALLOWED_ORIGINS || '').split(',').filter(Boolean)
    : true;

  adapter.enableCors({
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  });

  const app = await NestFactory.create<NestFastifyApplication>(WebsocketModule, adapter, {
    logger: ['error', 'warn', 'log'],
  });

  app.connectMicroservice({
    transport: Transport.GRPC,
    options: {
      url: `0.0.0.0:${grpcPort}`,
      package: 'ingestion',
      protoPath: resolveProtoPath(),
    },
  });

  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.enableShutdownHooks();

  await app.startAllMicroservices();
  await app.listen(port, host);

  logger.log(`WebSocket service running on http://${host}:${port}/graphql`);
  logger.log(`gRPC server running on 0.0.0.0:${grpcPort}`);
}

bootstrap();
