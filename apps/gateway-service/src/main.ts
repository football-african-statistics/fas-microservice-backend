import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { GatewayModule } from './gateway.module';
import fastifyHelmet from '@fastify/helmet';
import fastifyRateLimit from '@fastify/rate-limit';
import { trustedProxySetting } from '@fas/shared';

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function bootstrap(): Promise<void> {
  const retryDelay = 5000;
  let attempt = 1;

  while (true) {
    try {
      await tryBootstrap();
      return;
    } catch (error: any) {
      console.warn(
        `Gateway start attempt ${attempt} failed, retrying in ${retryDelay / 1000}s... (${error.message})`,
      );
      attempt++;
      await delay(retryDelay);
    }
  }
}

async function tryBootstrap(): Promise<void> {
  const port = process.env.GATEWAY_PORT ?? '3010';
  const host = process.env.GATEWAY_HOST ?? '0.0.0.0';
  const isProduction = process.env.NODE_ENV === 'production';

  const adapter = new FastifyAdapter({
    // Trust only the local Nginx/Docker hops that actually proxy requests.
    // `trustProxy: true` would let a client spoof X-Forwarded-For and bypass
    // the rate limiter.
    trustProxy: trustedProxySetting(),
    logger: false,
    bodyLimit: 50 * 1024 * 1024, //50MB
  });

  const getAllowedOrigins = (): string[] | string => {
    const origins = process.env.ALLOWED_ORIGINS;
    if (origins) return origins.split(',');
    return isProduction ? [] : ['http://localhost:3002', 'http://localhost:5173'];
  };

  adapter.enableCors({
    origin: getAllowedOrigins(),
    allowedHeaders: ['Origin', 'X-Requested-With', 'Accept', 'Content-Type', 'Authorization'],
    exposedHeaders: 'Authorization',
    credentials: isProduction || false,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  });

  const app = await NestFactory.create<NestFastifyApplication>(GatewayModule, adapter, {
    logger: isProduction ? ['error', 'warn'] : ['log', 'error', 'warn', 'debug'],
  });

  if (isProduction) {
    const fastifyInstance = app.getHttpAdapter().getInstance() as any;
    await fastifyInstance.register(fastifyHelmet, {
      contentSecurityPolicy: true,
      crossOriginEmbedderPolicy: false,
    });
    await fastifyInstance.register(fastifyRateLimit, {
      max: 300,
      timeWindow: '1 minute',
    });
  }

  app.enableShutdownHooks();

  await app.listen(port, host);
  console.log(`🚀 Gateway running at http://${host}:${port}/graphql`);
}

bootstrap();
