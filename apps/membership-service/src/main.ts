import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { ValidationPipe, Logger } from '@nestjs/common';
import { useContainer } from 'class-validator';
import { AppModule } from './app.module';

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  try {
    logger.log('Creating application...');
    const app = await NestFactory.create<NestFastifyApplication>(
      AppModule,
      new FastifyAdapter(),
      { logger: ['error', 'warn', 'log'] },
    );

    useContainer(app.select(AppModule), { fallbackOnErrors: true });

    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );

    app.enableShutdownHooks();

    const port = process.env.PORT || 3003;
    await app.listen(port, '0.0.0.0');
    logger.log(`🚀 Membership service running on http://localhost:${port}/graphql`);
  } catch (error) {
    logger.error(`❌ Failed to start: ${error}`);
    process.exit(1);
  }
}

bootstrap();
