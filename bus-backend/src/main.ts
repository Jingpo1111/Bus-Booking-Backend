import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  const config = app.get(ConfigService);

  // Allow the Vue frontend (another origin) to call this API from the browser.
  // FRONTEND_URL may list several origins separated by commas.
  app.enableCors({
    origin: config
      .get<string>('FRONTEND_URL', 'http://localhost:5173')
      .split(',')
      .map((origin) => origin.trim()),
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  await app.listen(config.get<number>('PORT', 3000));
}
void bootstrap();
