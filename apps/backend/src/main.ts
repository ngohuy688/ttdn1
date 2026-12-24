import 'dotenv/config';
import { json } from 'express';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app/app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const globalPrefix = 'api';
  const port = Number(process.env.BACKEND_PORT || process.env.PORT || 3001);

  const configuredOrigins = (
    process.env.FRONTEND_URL || 'http://localhost:3000,http://localhost:4200'
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  const allowedOrigins = Array.from(
    new Set([
      ...configuredOrigins,
      ...configuredOrigins.map((origin) =>
        origin.replace('://localhost', '://127.0.0.1'),
      ),
    ]),
  );

  app.setGlobalPrefix(globalPrefix);
  app.use(json({ limit: '2mb' }));
  app.enableShutdownHooks();
  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('MyOrg API')
    .setDescription(
      'Fullstack Monorepo API with OAuth 2.0 / OIDC + Internal JWT & Prisma',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup(`${globalPrefix}/docs`, app, document);

  await app.listen(port);
  Logger.log(`API running on http://localhost:${port}/${globalPrefix}`);
}

bootstrap();
