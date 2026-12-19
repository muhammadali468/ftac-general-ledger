import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { dailyCopy, DATABASE_URL, PORT, SQLITE_FILE } from './config';

async function bootstrap() {
  dailyCopy();
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false, logger: ['error', 'warn'] });
  app.useBodyParser('json', { limit: '50mb' }); // backups can be large
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // correct client address behind Render/Railway/nginx, for the login limit
  app.use((_req: any, res: any, next: () => void) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.enableShutdownHooks();
  await app.listen(PORT, process.env.HOST || '0.0.0.0');
  console.log(`General Ledger is running. Open http://localhost:${PORT} in your browser.`);
  console.log(DATABASE_URL ? 'Saving books in the PostgreSQL database.' : `Saving books in ${SQLITE_FILE}`);
  console.log('Keep this window open while people use the ledger. Press Ctrl+C to stop it.');
}
bootstrap();
