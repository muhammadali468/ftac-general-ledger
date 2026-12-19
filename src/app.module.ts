import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ServeStaticModule } from '@nestjs/serve-static';
import { ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import * as path from 'path';
import { AuthController } from './auth/auth.controller';
import { AuthGuard } from './auth/auth.guard';
import { AuthService } from './auth/auth.service';
import { BackupController } from './backup/backup.controller';
import { BackupService } from './backup/backup.service';
import { BooksController } from './books/books.controller';
import { BooksService } from './books/books.service';
import { ReportsService } from './books/reports.service';
import { VouchersService } from './books/vouchers.service';
import { DATABASE_URL, jwtSecret, ROOT, saveSqlite, SQLITE_FILE, TOKEN_HOURS } from './config';
import { ENTITIES, User } from './entities';
import { HealthController } from './health.controller';
import { UsersController } from './users/users.controller';
import { UsersService } from './users/users.service';

const database = DATABASE_URL
  ? {
      type: 'postgres' as const,
      url: DATABASE_URL,
      ssl: process.env.DATABASE_SSL === 'false' ? false : { rejectUnauthorized: false },
    }
  : {
      type: 'sqljs' as const,
      location: SQLITE_FILE,
      autoSave: true,
      autoSaveCallback: saveSqlite,
    };

@Module({
  imports: [
    TypeOrmModule.forRoot({ ...database, entities: ENTITIES, synchronize: true }),
    TypeOrmModule.forFeature([User]),
    JwtModule.register({ global: true, secret: jwtSecret(), signOptions: { expiresIn: `${TOKEN_HOURS}h` } }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 10 }]),
    ServeStaticModule.forRoot({ rootPath: path.join(ROOT, 'public'), exclude: ['/api/{*path}'] }),
  ],
  controllers: [AuthController, UsersController, BooksController, BackupController, HealthController],
  providers: [
    AuthService, UsersService, BooksService, VouchersService, ReportsService, BackupService,
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
})
export class AppModule {}
